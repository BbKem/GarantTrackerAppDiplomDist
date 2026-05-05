// admin/PhotoConfirmationsTab.js
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator
} from 'react-native';
import { ref, onValue, off, update } from 'firebase/database';
import { db } from '../config';
import { showAlert, showConfirm } from '../utils/notifications';

const PhotoConfirmationsTab = () => {
  const [confirmations, setConfirmations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const confirmationsRef = ref(db, 'photoConfirmations');
    const unsubscribe = onValue(confirmationsRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        const confirmationsList = Object.entries(data)
          .map(([id, confirmation]) => ({ id, ...confirmation }))
          .filter(c => c.status === 'pending')
          .sort((a, b) => b.timestamp - a.timestamp);
        setConfirmations(confirmationsList);
      } else {
        setConfirmations([]);
      }
      setLoading(false);
    });
    return () => off(confirmationsRef, 'value', unsubscribe);
  }, []);

  // admin/PhotoConfirmationsTab.js
// Нужно заменить блок с completionGeo

const handleApprove = (confirmation) => {
  let actionText = '';
  if (confirmation.type === 'arrival') actionText = 'прибытие';
  if (confirmation.type === 'completionGeo') actionText = 'геолокацию завершения';
  if (confirmation.type === 'completion') actionText = 'завершение';

  showConfirm(
    'Подтверждение',
    `Подтвердить ${actionText} задачи?`,
    async () => {
      try {
        // Обновляем статус подтверждения в photoConfirmations
        await update(ref(db, `photoConfirmations/${confirmation.id}`), {
          status: 'approved',
          approvedAt: Date.now(),
          approvedBy: 'admin'
        });

        const taskRef = ref(db, `tasks/${confirmation.workerId}/${confirmation.taskId}`);
        
        if (confirmation.type === 'arrival') {
          // Подтверждение прибытия
          await update(taskRef, {
            isOnSite: true,
            status: 'onSite',
            lastChecked: new Date().toISOString(),
            confirmedByPhoto: true,
            arrival: {
              verified: true,
              verifiedAt: new Date().toISOString(),
              verificationType: 'photo',
              photoId: confirmation.id
            }
          });
          showAlert('Успех', 'Прибытие подтверждено');
          
        } else if (confirmation.type === 'completionGeo') {
          // ✅ ИСПРАВЛЕНО: ТОЛЬКО подтверждаем геолокацию, НЕ завершаем задачу!
          await update(taskRef, {
            'completionGeo/verified': true,
            'completionGeo/verifiedAt': new Date().toISOString(),
            'completionGeo/verificationType': 'photo',
            'completionGeo/photoId': confirmation.id,
            'status': 'waitingForReport'  // 👈 Новый статус
            // НЕ меняем completed!
            // НЕ меняем isOnSite!
          });
          showAlert('Успех', 'Геолокация завершения подтверждена. Теперь работник может составить отчёт.');
          
        } else if (confirmation.type === 'completion') {
          // Подтверждение завершения (отчёта)
          await update(taskRef, {
            completed: true,
            status: 'completed',
            completedAt: new Date().toISOString(),
            completedByPhoto: true
          });
          showAlert('Успех', 'Задача завершена');
        }
        
      } catch (error) {
        console.error('Ошибка подтверждения:', error);
        showAlert('Ошибка', 'Не удалось подтвердить');
      }
    }
  );
};

  const handleReject = (confirmation) => {
    let actionText = '';
    if (confirmation.type === 'arrival') actionText = 'прибытие';
    if (confirmation.type === 'completionGeo') actionText = 'геолокацию завершения';
    if (confirmation.type === 'completion') actionText = 'завершение';

    showConfirm(
      'Отклонение',
      `Вы уверены, что хотите отклонить ${actionText}?`,
      async () => {
        try {
          await update(ref(db, `photoConfirmations/${confirmation.id}`), {
            status: 'rejected',
            rejectedAt: Date.now()
          });
          
          const taskRef = ref(db, `tasks/${confirmation.workerId}/${confirmation.taskId}`);
          
          if (confirmation.type === 'arrival') {
            await update(taskRef, {
              isOnSite: false,
              confirmedByPhoto: null,
              lastChecked: null
            });
          } else if (confirmation.type === 'completionGeo') {
            await update(taskRef, {
              'completionGeo/verified': false,
              'completionGeo/verificationType': null
            });
          } else if (confirmation.type === 'completion') {
            await update(taskRef, {
              completed: false,
              status: 'onSite',
              completedAt: null,
              completedByPhoto: null
            });
          }
          
          showAlert('Успех', 'Запрос отклонен');
        } catch (error) {
          console.error('Ошибка отклонения:', error);
          showAlert('Ошибка', 'Не удалось отклонить запрос');
        }
      }
    );
  };

  const getTypeConfig = (type) => {
    if (type === 'arrival') {
      return { text: 'Прибытие', color: '#1F4E8C', bgColor: '#E8F0FA' };
    }
    if (type === 'completionGeo') {
      return { text: 'Геолокация завершения', color: '#FF9800', bgColor: '#FFF3E0' };
    }
    return { text: 'Завершение', color: '#4CAF50', bgColor: '#E8F5E9' };
  };

  const renderConfirmationItem = ({ item }) => {
    const typeConfig = getTypeConfig(item.type);
    
    return (
      <View style={styles.confirmationCard}>
        <View style={styles.cardHeader}>
          <View style={[styles.typeBadge, { backgroundColor: typeConfig.bgColor }]}>
            <Text style={[styles.typeIcon, { color: typeConfig.color }]}>
              {typeConfig.icon}
            </Text>
            <Text style={[styles.typeText, { color: typeConfig.color }]}>
              {typeConfig.text}
            </Text>
          </View>
          <Text style={styles.timestamp}>
            {new Date(item.timestamp).toLocaleString()}
          </Text>
        </View>

        <View style={styles.workerInfo}>
          <Text style={styles.workerName}>{item.workerName}</Text>
        </View>

        <View style={styles.taskInfo}>
          <Text style={styles.taskTitle}>{item.taskTitle}</Text>
          <View style={styles.addressRow}>
            <Text style={styles.taskAddress}>{item.location}</Text>
          </View>
        </View>

        <View style={styles.photoContainer}>
          <Image source={{ uri: item.photo }} style={styles.photo} />
        </View>

        <View style={styles.attemptInfo}>
          <Text style={styles.attemptText}>
            Попытка #{item.attempts}
          </Text>
        </View>

        <View style={styles.actionButtons}>
          <TouchableOpacity 
            style={[styles.actionButton, styles.approveButton]}
            onPress={() => handleApprove(item)}
          >
            <Text style={styles.actionButtonText}>Подтвердить</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.actionButton, styles.rejectButton]}
            onPress={() => handleReject(item)}
          >
            <Text style={styles.actionButtonText}>Отклонить</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#1F4E8C" />
      </View>
    );
  }

  if (confirmations.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyText}>Нет ожидающих подтверждений</Text>
        <Text style={styles.emptySubtext}>
          Запросы на фото-подтверждение появятся здесь
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerSection}>
        <Text style={styles.taskCountText}>
          Всего на проверке: {confirmations.length}
        </Text>
      </View>

      <FlatList
        data={confirmations}
        renderItem={renderConfirmationItem}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerSection: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingHorizontal: 0,
    paddingVertical: 12,
    backgroundColor: '#F4F7FB',
  },
  taskCountText: {
    fontSize: 14,
    color: '#8FA3BF',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyText: {
    fontSize: 16,
    color: '#8FA3BF',
    marginTop: 16,
    marginBottom: 8,
    fontWeight: '500',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#8FA3BF',
    textAlign: 'center',
  },
  listContent: {
    paddingBottom: 20,
  },
  confirmationCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 6,
  },
  typeIcon: {
    fontSize: 12,
  },
  typeText: {
    fontSize: 12,
    fontWeight: '500',
  },
  timestamp: {
    color: '#8FA3BF',
    fontSize: 11,
  },
  workerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  workerIcon: {
    fontSize: 16,
  },
  workerName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1A1A1A',
  },
  taskInfo: {
    marginBottom: 12,
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addressIcon: {
    fontSize: 12,
  },
  taskAddress: {
    flex: 1,
    fontSize: 13,
    color: '#8FA3BF',
  },
  photoContainer: {
    marginBottom: 12,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  photo: {
    width: '100%',
    height: 200,
    backgroundColor: '#F4F7FB',
    resizeMode: 'cover',
  },
  attemptInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    paddingVertical: 6,
    backgroundColor: '#FFF8E7',
    borderRadius: 8,
    gap: 6,
  },
  attemptIcon: {
    fontSize: 12,
  },
  attemptText: {
    color: '#FF9800',
    fontSize: 11,
    fontWeight: '500',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  approveButton: {
    backgroundColor: '#4CAF50',
  },
  rejectButton: {
    backgroundColor: '#FF6B6B',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
});

export default PhotoConfirmationsTab;