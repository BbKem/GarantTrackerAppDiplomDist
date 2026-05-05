// worker/ReportFormModal.js
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Image,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Platform
} from 'react-native';
import { ref, update } from 'firebase/database';
import { db } from '../config';
import { showAlert } from '../utils/notifications';
import { pickImage } from '../utils/imagePicker';

const ReportFormModal = ({ 
  visible, 
  onClose, 
  task, 
  user,
  onSubmitSuccess 
}) => {
  const [photos, setPhotos] = useState([]);
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);
  const [attempts, setAttempts] = useState(1);

  useEffect(() => {
    if (visible && task) {
      if (task.report?.status === 'rejected') {
        setPhotos(task.report.photos || []);
        setDescription(task.report.description || '');
        setAttempts((task.report.attempts || 0) + 1);
      } else {
        setPhotos([]);
        setDescription('');
        setAttempts(1);
      }
    }
  }, [visible, task]);

  const handleAddPhoto = async () => {
    try {
      const result = await pickImage();
      if (!result.canceled && result.assets && result.assets[0]) {
        setPhotos([...photos, `data:image/jpeg;base64,${result.assets[0].base64}`]);
      }
    } catch (error) {
      console.error('Ошибка выбора фото:', error);
      showAlert('Ошибка', 'Не удалось добавить фото');
    }
  };

  const handleRemovePhoto = (index) => {
    const newPhotos = [...photos];
    newPhotos.splice(index, 1);
    setPhotos(newPhotos);
  };

  const handleSubmit = async () => {
  if (photos.length === 0) {
    showAlert('Ошибка', 'Добавьте хотя бы одно фото выполненной работы');
    return;
  }
  
  if (!description.trim()) {
    showAlert('Ошибка', 'Опишите, что было сделано');
    return;
  }
  
  if (description.trim().length < 10) {
    showAlert('Ошибка', 'Описание должно быть не менее 10 символов');
    return;
  }

  setUploading(true);
  
  try {
    const taskRef = ref(db, `tasks/${user.username}/${task.id}`);
    
    await update(taskRef, {
      status: 'reportPending', // 👈 Меняем статус
      report: {
        photos: photos,
        description: description.trim(),
        submittedAt: Date.now(),
        attempts: attempts,
        status: 'pending',
        rejectionReason: null
      }
    });
    
    showAlert('Успех', 'Отчёт отправлен на проверку администратору');
    onSubmitSuccess();
    onClose();
  } catch (error) {
    console.error('Ошибка отправки отчёта:', error);
    showAlert('Ошибка', 'Не удалось отправить отчёт');
  } finally {
    setUploading(false);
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
            <Text style={styles.title}>Отчёт о выполненной работе</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.taskCard}>
              <Text style={styles.taskName}>{task.title}</Text>
              <Text style={styles.taskAddress}>{task.location}</Text>
              <Text style={styles.taskDateTime}>{task.date} {task.time}</Text>
            </View>

            {task.report?.status === 'rejected' && (
              <View style={styles.rejectionWarning}>
                <Text style={styles.rejectionTitle}>Отчёт был отклонён</Text>
                <Text style={styles.rejectionReason}>
                  Причина: {task.report.rejectionReason || 'Не указана'}
                </Text>
                <Text style={styles.rejectionHint}>
                  Пожалуйста, исправьте замечания и отправьте отчёт снова
                </Text>
              </View>
            )}

            <Text style={styles.sectionTitle}>Фото выполненной работы</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photosContainer}>
              {photos.map((photo, index) => (
                <View key={index} style={styles.photoWrapper}>
                  <Image source={{ uri: photo }} style={styles.photo} />
                  <TouchableOpacity 
                    style={styles.removePhotoButton}
                    onPress={() => handleRemovePhoto(index)}
                  >
                    <Text style={styles.removePhotoText}>✕</Text>
                  </TouchableOpacity>
                </View>
              ))}
              <TouchableOpacity style={styles.addPhotoButton} onPress={handleAddPhoto}>
                <Text style={styles.addPhotoText}>+</Text>
                <Text style={styles.addPhotoLabel}>Добавить фото</Text>
              </TouchableOpacity>
            </ScrollView>

            <Text style={styles.sectionTitle}>Описание выполненных работ</Text>
            <TextInput
              style={styles.descriptionInput}
              multiline
              numberOfLines={5}
              placeholder="Что было сделано? Опишите подробно..."
              placeholderTextColor="#8FA3BF"
              value={description}
              onChangeText={setDescription}
              editable={!uploading}
            />

            <Text style={styles.attemptText}>
              Попытка отправки: {attempts}
            </Text>

            <TouchableOpacity
              style={[styles.submitButton, uploading && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={uploading}
            >
              {uploading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.submitButtonText}>Отправить на проверку</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 34,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A1A',
    flex: 1,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F4F7FB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: 16,
    color: '#8FA3BF',
    fontWeight: '500',
  },
  taskCard: {
    backgroundColor: '#F8FAFE',
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  taskName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 6,
  },
  taskAddress: {
    fontSize: 13,
    color: '#8FA3BF',
  },
  taskDateTime: {
    fontSize: 12,
    color: '#1F4E8C',
    marginTop: 4,
  },
  rejectionWarning: {
    backgroundColor: '#FFF3E0',
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#FFE0B2',
  },
  rejectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FF9800',
    marginBottom: 8,
  },
  rejectionReason: {
    fontSize: 13,
    color: '#E65100',
    marginBottom: 8,
  },
  rejectionHint: {
    fontSize: 12,
    color: '#8FA3BF',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 12,
    marginTop: 8,
  },
  photosContainer: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  photoWrapper: {
    position: 'relative',
    marginRight: 12,
  },
  photo: {
    width: 100,
    height: 100,
    borderRadius: 10,
    backgroundColor: '#F4F7FB',
  },
  removePhotoButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FF6B6B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  removePhotoText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  addPhotoButton: {
    width: 100,
    height: 100,
    borderRadius: 10,
    backgroundColor: '#F8FAFE',
    borderWidth: 2,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addPhotoText: {
    fontSize: 24,
    color: '#1F4E8C',
    marginBottom: 4,
  },
  addPhotoLabel: {
    fontSize: 10,
    color: '#8FA3BF',
  },
  descriptionInput: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: '#1A1A1A',
    backgroundColor: '#FFFFFF',
    minHeight: 120,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  attemptText: {
    fontSize: 11,
    color: '#8FA3BF',
    textAlign: 'center',
    marginBottom: 16,
  },
  submitButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  submitButtonDisabled: {
    backgroundColor: '#A5D6A7',
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default ReportFormModal;