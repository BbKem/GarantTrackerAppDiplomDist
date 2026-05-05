// admin/ReportsTab.js
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Modal,
  TextInput,
  ScrollView
} from 'react-native';
import { ref, onValue, off, update } from 'firebase/database';
import { db } from '../config';
import { showAlert } from '../utils/notifications';

const ReportsTab = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processing, setProcessing] = useState(false);

useEffect(() => {
  const tasksRef = ref(db, 'tasks');
  
  const unsubscribe = onValue(tasksRef, (snapshot) => {
    if (snapshot.exists()) {
      const data = snapshot.val();
      const pendingReports = [];
      
      Object.entries(data).forEach(([workerId, workerTasks]) => {
        Object.entries(workerTasks).forEach(([taskId, task]) => {
          // ✅ Уже правильное условие
          if (task.status === 'reportPending' && task.report?.status === 'pending') {
            pendingReports.push({
              id: `${workerId}_${taskId}`,
              taskId: taskId,
              workerId: workerId,
              workerName: workerId,
              taskTitle: task.title,
              taskLocation: task.location,
              taskDate: task.date,
              taskTime: task.time,
              photos: task.report?.photos || [],
              description: task.report?.description || '',
              attempts: task.report?.attempts || 1,
              submittedAt: task.report?.submittedAt,
              geolocationVerified: task.completionGeo?.verified || false
            });
          }
        });
      });
      
      pendingReports.sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
      setReports(pendingReports);
    } else {
      setReports([]);
    }
    setLoading(false);
  });

  return () => off(tasksRef, 'value', unsubscribe);
}, []);

  const handleApprove = async (report) => {
    setProcessing(true);
    try {
      const taskRef = ref(db, `tasks/${report.workerId}/${report.taskId}`);
      
      await update(taskRef, {
        status: 'completed',
        completed: true,
        completedAt: new Date().toISOString(),
        'report/status': 'approved',
        'report/approvedAt': Date.now()
      });
      
      showAlert('Успех', 'Отчёт подтверждён, задача завершена');
      setModalVisible(false);
      setSelectedReport(null);
    } catch (error) {
      console.error('Ошибка подтверждения:', error);
      showAlert('Ошибка', 'Не удалось подтвердить отчёт');
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      showAlert('Ошибка', 'Укажите причину отклонения');
      return;
    }
    
    setProcessing(true);
    try {
      const taskRef = ref(db, `tasks/${selectedReport.workerId}/${selectedReport.taskId}`);
      
      await update(taskRef, {
        status: 'onSite',
        'report/status': 'rejected',
        'report/rejectionReason': rejectionReason.trim(),
        'report/rejectedAt': Date.now()
      });
      
      showAlert('Успех', 'Отчёт отклонён. Работник сможет исправить и отправить снова.');
      setModalVisible(false);
      setSelectedReport(null);
      setRejectionReason('');
    } catch (error) {
      console.error('Ошибка отклонения:', error);
      showAlert('Ошибка', 'Не удалось отклонить отчёт');
    } finally {
      setProcessing(false);
    }
  };

  const openReportModal = (report) => {
    setSelectedReport(report);
    setRejectionReason('');
    setModalVisible(true);
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'Дата не указана';
    return new Date(timestamp).toLocaleString('ru-RU');
  };

  const renderReportItem = ({ item }) => (
    <TouchableOpacity 
      style={styles.reportCard}
      onPress={() => openReportModal(item)}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.taskTitle} numberOfLines={1}>{item.taskTitle}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Попытка {item.attempts}</Text>
        </View>
      </View>
      
      <View style={styles.workerInfo}>
        <Text style={styles.workerLabel}>Работник:</Text>
        <Text style={styles.workerName}>{item.workerName}</Text>
      </View>
      
      <View style={styles.addressInfo}>
        <Text style={styles.addressLabel}>Адрес:</Text>
        <Text style={styles.address} numberOfLines={2}>{item.taskLocation}</Text>
      </View>
      
      <View style={styles.timeInfo}>
        <Text style={styles.timeLabel}>Отправлен:</Text>
        <Text style={styles.time}>{formatDate(item.submittedAt)}</Text>
      </View>
      
      <View style={styles.photosPreview}>
        {item.photos.slice(0, 3).map((photo, index) => (
          <Image key={index} source={{ uri: photo }} style={styles.thumbnail} />
        ))}
        {item.photos.length > 3 && (
          <View style={styles.morePhotos}>
            <Text style={styles.morePhotosText}>+{item.photos.length - 3}</Text>
          </View>
        )}
      </View>
      
      <Text style={styles.descriptionPreview} numberOfLines={2}>
        {item.description}
      </Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#1F4E8C" />
      </View>
    );
  }

  if (reports.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyText}> Нет отчётов на проверке</Text>
        <Text style={styles.emptySubtext}>
          Когда работники отправят отчёты, они появятся здесь
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerSection}>
        <Text style={styles.taskCountText}>
          Отчётов на проверке: {reports.length}
        </Text>
      </View>

      <FlatList
        data={reports}
        renderItem={renderReportItem}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Проверка отчёта</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>

            {selectedReport && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.infoSection}>
                  <Text style={styles.infoLabel}>Задача:</Text>
                  <Text style={styles.infoValue}>{selectedReport.taskTitle}</Text>
                  
                  <Text style={styles.infoLabel}>Работник:</Text>
                  <Text style={styles.infoValue}>{selectedReport.workerName}</Text>
                  
                  <Text style={styles.infoLabel}>Адрес:</Text>
                  <Text style={styles.infoValue}>{selectedReport.taskLocation}</Text>
                  
                  <Text style={styles.infoLabel}>Плановое время:</Text>
                  <Text style={styles.infoValue}>{selectedReport.taskDate} {selectedReport.taskTime}</Text>
                  
                  <Text style={styles.infoLabel}>Попытка:</Text>
                  <Text style={styles.infoValue}>{selectedReport.attempts}</Text>
                  
                  <Text style={styles.infoLabel}>Геолокация завершения:</Text>
                  <Text style={[
                    styles.infoValue,
                    { color: selectedReport.geolocationVerified ? '#4CAF50' : '#FF9800' }
                  ]}>
                    {selectedReport.geolocationVerified ? 'Подтверждена' : 'Ожидает подтверждения'}
                  </Text>
                </View>

                <Text style={styles.sectionTitle}>Фото выполненной работы</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photosContainer}>
                  {selectedReport.photos.map((photo, index) => (
                    <Image key={index} source={{ uri: photo }} style={styles.fullPhoto} />
                  ))}
                </ScrollView>

                <Text style={styles.sectionTitle}>Описание работ</Text>
                <View style={styles.descriptionBox}>
                  <Text style={styles.descriptionText}>{selectedReport.description}</Text>
                </View>

                <Text style={styles.sectionTitle}>Причина отклонения (если нужно)</Text>
                <TextInput
                  style={styles.rejectionInput}
                  multiline
                  numberOfLines={3}
                  placeholder="Укажите причину, если отклоняете отчёт..."
                  placeholderTextColor="#8FA3BF"
                  value={rejectionReason}
                  onChangeText={setRejectionReason}
                  editable={!processing}
                />

                <View style={styles.actionButtons}>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.approveButton]}
                    onPress={() => handleApprove(selectedReport)}
                    disabled={processing}
                  >
                    <Text style={styles.actionButtonText}>Подтвердить</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionButton, styles.rejectButton]}
                    onPress={handleReject}
                    disabled={processing}
                  >
                    <Text style={styles.actionButtonText}>Отклонить</Text>
                  </TouchableOpacity>
                </View>
                
                {processing && (
                  <ActivityIndicator size="small" color="#1F4E8C" style={styles.processingIndicator} />
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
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
  reportCard: {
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
  taskTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  badge: {
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 10,
    color: '#FF9800',
    fontWeight: '500',
  },
  workerInfo: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  workerLabel: {
    width: 70,
    fontSize: 12,
    color: '#8FA3BF',
  },
  workerName: {
    flex: 1,
    fontSize: 13,
    color: '#1A1A1A',
    fontWeight: '500',
  },
  addressInfo: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  addressLabel: {
    width: 70,
    fontSize: 12,
    color: '#8FA3BF',
  },
  address: {
    flex: 1,
    fontSize: 13,
    color: '#4A5568',
  },
  timeInfo: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  timeLabel: {
    width: 70,
    fontSize: 12,
    color: '#8FA3BF',
  },
  time: {
    flex: 1,
    fontSize: 12,
    color: '#8FA3BF',
  },
  photosPreview: {
    flexDirection: 'row',
    marginBottom: 8,
    gap: 8,
  },
  thumbnail: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#F4F7FB',
  },
  morePhotos: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#F4F7FB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  morePhotosText: {
    fontSize: 14,
    color: '#1F4E8C',
    fontWeight: '600',
  },
  descriptionPreview: {
    fontSize: 12,
    color: '#8FA3BF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    width: '90%',
    maxHeight: '85%',
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  closeButton: {
    fontSize: 20,
    color: '#8FA3BF',
  },
  infoSection: {
    backgroundColor: '#F8FAFE',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  infoLabel: {
    fontSize: 12,
    color: '#8FA3BF',
    marginTop: 8,
  },
  infoValue: {
    fontSize: 14,
    color: '#1A1A1A',
    marginBottom: 8,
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
  fullPhoto: {
    width: 200,
    height: 200,
    borderRadius: 12,
    marginRight: 12,
    backgroundColor: '#F4F7FB',
  },
  descriptionBox: {
    backgroundColor: '#F8FAFE',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  descriptionText: {
    fontSize: 14,
    color: '#1A1A1A',
    lineHeight: 20,
  },
  rejectionInput: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: '#1A1A1A',
    backgroundColor: '#FFFFFF',
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  approveButton: {
    backgroundColor: '#4CAF50',
  },
  rejectButton: {
    backgroundColor: '#FF6B6B',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  processingIndicator: {
    marginTop: 16,
  },
});

export default ReportsTab;