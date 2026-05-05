// worker/CompletionGeoModal.js
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Platform
} from 'react-native';
import { ref, update, push, set } from 'firebase/database';
import { db } from '../config';
import { showAlert } from '../utils/notifications';
import { takePhoto } from '../utils/imagePicker';
import * as Location from 'expo-location';
import haversineDistance from 'haversine-distance';

const CompletionGeoModal = ({ 
  visible, 
  onClose, 
  task, 
  user,
  onSuccess 
}) => {
  const [loading, setLoading] = useState(false);
  const [usePhoto, setUsePhoto] = useState(false);
  const [photo, setPhoto] = useState(null);

  const handleGPSConfirm = async () => {
    setLoading(true);
    
    try {
      if (Platform.OS === 'web') {
        if (!navigator.geolocation) {
          showAlert('Ошибка', 'Ваш браузер не поддерживает геолокацию');
          setLoading(false);
          return;
        }

        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const { latitude, longitude, accuracy } = position.coords;
            
            if (accuracy > 300) {
              showAlert('Низкая точность', `Точность ±${Math.round(accuracy)} метров. Попробуйте ещё раз или используйте фото.`);
              setLoading(false);
              return;
            }
            
            const distance = haversineDistance(
              { latitude, longitude },
              task.coordinates
            );
            
            if (distance > 300) {
              showAlert('Слишком далеко', `Вы находитесь в ${Math.round(distance)} метрах от объекта. Подойдите ближе.`);
              setLoading(false);
              return;
            }
            
            await update(ref(db, `tasks/${user.username}/${task.id}`), {
              'completionGeo/verified': true,
              'completionGeo/verifiedAt': new Date().toISOString(),
              'completionGeo/verificationType': 'gps',
              'completionGeo/location': { latitude, longitude, accuracy },
              'status': 'waitingForReport'
            });
            
            showAlert('Успех', 'Местоположение подтверждено! Теперь можно составить отчёт.');
            onSuccess();
            onClose();
          },
          (error) => {
            console.error('Geolocation error:', error);
            showAlert('Ошибка', 'Не удалось определить местоположение. Попробуйте использовать фото.');
            setLoading(false);
          },
          { enableHighAccuracy: true, timeout: 15000 }
        );
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          showAlert('Ошибка', 'Требуется доступ к геолокации');
          setLoading(false);
          return;
        }
        
        const currentLocation = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
          timeout: 15000
        });
        
        const { coords } = currentLocation;
        
        if (coords.accuracy > 300) {
          showAlert('Низкая точность', `Точность ±${Math.round(coords.accuracy)} метров. Попробуйте ещё раз или используйте фото.`);
          setLoading(false);
          return;
        }
        
        const distance = haversineDistance(
          { latitude: coords.latitude, longitude: coords.longitude },
          task.coordinates
        );
        
        if (distance > 300) {
          showAlert('Слишком далеко', `Вы находитесь в ${Math.round(distance)} метрах от объекта. Подойдите ближе.`);
          setLoading(false);
          return;
        }
        
        await update(ref(db, `tasks/${user.username}/${task.id}`), {
          'completionGeo/verified': true,
          'completionGeo/verifiedAt': new Date().toISOString(),
          'completionGeo/verificationType': 'gps',
          'completionGeo/location': { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy },
          'status': 'waitingForReport'
        });
        
        showAlert('Успех', 'Местоположение подтверждено! Теперь можно составить отчёт.');
        onSuccess();
        onClose();
      }
    } catch (error) {
      console.error('Ошибка:', error);
      showAlert('Ошибка', 'Не удалось подтвердить местоположение');
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoConfirm = async () => {
    if (!photo) {
      try {
        const result = await takePhoto();
        if (!result.canceled && result.assets && result.assets[0]) {
          setPhoto(result.assets[0]);
        }
      } catch (error) {
        showAlert('Ошибка', 'Не удалось сделать фото');
      }
      return;
    }
    
    setLoading(true);
    try {
      const confirmationRef = ref(db, 'photoConfirmations');
      const newConfirmationRef = push(confirmationRef);
      
      await set(newConfirmationRef, {
        taskId: task.id,
        taskTitle: task.title,
        workerId: user.username,
        workerName: user.username,
        photo: `data:image/jpeg;base64,${photo.base64}`,
        type: 'completionGeo',
        timestamp: Date.now(),
        status: 'pending',
        attempts: 1,
        location: task.location
      });
      
      showAlert('Успех', 'Фото отправлено на проверку администратору. После подтверждения вы сможете составить отчёт.');
      onClose();
    } catch (error) {
      showAlert('Ошибка', 'Не удалось отправить фото');
    } finally {
      setLoading(false);
    }
  };

  if (!task) return null;

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.modalContainer}>
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <Text style={styles.title}>📍 Подтверждение местоположения</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.closeButton}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>
            Подтвердите, что вы находитесь на месте выполнения задачи
          </Text>

          {!usePhoto ? (
            <TouchableOpacity 
              style={styles.gpsButton}
              onPress={handleGPSConfirm}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.gpsButtonText}>📍 Определить местоположение (GPS)</Text>
              )}
            </TouchableOpacity>
          ) : (
            <View style={styles.photoContainer}>
              {!photo ? (
                <TouchableOpacity style={styles.cameraButton} onPress={handlePhotoConfirm}>
                  <Text style={styles.cameraButtonText}>📷 Сделать фото объекта</Text>
                  <Text style={styles.cameraHint}>Сфотографируйте объект или вывеску</Text>
                </TouchableOpacity>
              ) : (
                <View>
                  <Image source={{ uri: photo.uri }} style={styles.previewImage} />
                  <TouchableOpacity 
                    style={styles.retakeButton}
                    onPress={() => setPhoto(null)}
                  >
                    <Text style={styles.retakeButtonText}>Переснять</Text>
                  </TouchableOpacity>
                </View>
              )}
              
              {photo && (
                <TouchableOpacity 
                  style={styles.submitPhotoButton}
                  onPress={handlePhotoConfirm}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.submitPhotoButtonText}>Отправить на проверку</Text>
                  )}
                </TouchableOpacity>
              )}
            </View>
          )}

          <TouchableOpacity 
            style={styles.switchButton}
            onPress={() => setUsePhoto(!usePhoto)}
          >
            <Text style={styles.switchButtonText}>
              {usePhoto ? '← Попробовать GPS' : 'GPS не работает? → Отправить фото'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    width: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  closeButton: {
    fontSize: 20,
    color: '#8FA3BF',
  },
  subtitle: {
    fontSize: 14,
    color: '#8FA3BF',
    marginBottom: 20,
    textAlign: 'center',
  },
  gpsButton: {
    backgroundColor: '#1F4E8C',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  gpsButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  photoContainer: {
    marginBottom: 12,
  },
  cameraButton: {
    alignItems: 'center',
    paddingVertical: 32,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    borderRadius: 12,
    backgroundColor: '#F8FAFE',
  },
  cameraButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F4E8C',
    marginBottom: 8,
  },
  cameraHint: {
    fontSize: 12,
    color: '#8FA3BF',
  },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    marginBottom: 12,
  },
  retakeButton: {
    alignItems: 'center',
    paddingVertical: 8,
    backgroundColor: '#F4F7FB',
    borderRadius: 8,
    marginBottom: 12,
  },
  retakeButtonText: {
    color: '#1F4E8C',
    fontSize: 14,
  },
  submitPhotoButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitPhotoButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  switchButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  switchButtonText: {
    color: '#1F4E8C',
    fontSize: 13,
  },
});

export default CompletionGeoModal;