// worker/WorkerActiveTasksTab.js - исправленный
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import TaskList from '../common/TaskList';
import TaskCard from '../common/TaskCard';

const WorkerActiveTasksTab = ({ 
  tasks, 
  user, 
  loadingTasks, 
  onConfirmLocation,
  onCompleteTask,        // новая функция - завершение задачи (с геолокацией + отчёт)
  onOpenReportForm,      // для повторной отправки после отклонения
  pendingConfirmations 
}) => {
  const activeTasks = tasks.filter(t => t.assignedTo === user.username && !t.completed);

 const getTaskStatus = (task) => {
  const hasPendingArrival = pendingConfirmations?.some(
    p => p.taskId === task.id && p.type === 'arrival' && p.status === 'pending'
  );
  const hasPendingCompletionGeo = pendingConfirmations?.some(
    p => p.taskId === task.id && p.type === 'completionGeo' && p.status === 'pending'
  );
  
  if (hasPendingArrival) return 'arrivalPending';
  if (hasPendingCompletionGeo) return 'completionGeoPending';
  if (task.status === 'reportPending') return 'reportPending';
  if (task.status === 'waitingForReport') return 'waitingForReport'; // 👈 НОВЫЙ СТАТУС
  if (task.completed) return 'completed';
  if (task.isOnSite) return 'onSite';
  return 'assigned';
};

  const getStatusConfig = (status) => {
  switch (status) {
    case 'arrivalPending':
      return { text: 'Фото прибытия на проверке', color: '#FF9800' };
    case 'completionGeoPending':
      return { text: 'Фото завершения на проверке', color: '#FF9800' }; // 👈 ИСПРАВЛЕНО
    case 'waitingForReport':
      return { text: 'Ожидание отчёта', color: '#2196F3' }; // 👈 НОВЫЙ СТАТУС
    case 'reportPending':
      return { text: 'Отчёт на проверке', color: '#FF9800' };
    case 'onSite':
      return { text: 'На месте', color: '#4CAF50' };
    case 'completed':
      return { text: 'Завершена', color: '#4CAF50' };
    default:
      return { text: 'Не подтверждено', color: '#FF6B6B' };
  }
};

 const handleCompletePress = (item) => {
  // Проверяем, был ли уже отклонён отчёт
  if (item.report?.status === 'rejected') {
    // Отчёт был отклонён - открываем форму для исправления
    onOpenReportForm(item);
  } else if (item.completionGeo?.verified === true || item.status === 'waitingForReport') {
    // Геолокация уже подтверждена - открываем форму отчёта
    onOpenReportForm(item);
  } else {
    // Первый раз - проверяем геолокацию
    onCompleteTask(item);
  }
};

  const renderTaskItem = ({ item }) => {
  const status = getTaskStatus(item);
  const statusConfig = getStatusConfig(status);
  const isLoading = loadingTasks[item.id] || false;
  
  const canConfirmArrival = !item.isOnSite && 
                            status !== 'arrivalPending' && 
                            status !== 'completionGeoPending';

  // Показываем кнопку "Завершить задачу" только когда:
  // 1. На месте ИЛИ
  // 2. Ждёт отчёт после подтверждения геолокации
  const showCompleteButton = (item.isOnSite || status === 'waitingForReport') && 
                             status !== 'reportPending' &&
                             status !== 'completionGeoPending';

  // Текст на кнопке зависит от ситуации
  const getCompleteButtonText = () => {
    if (item.report?.status === 'rejected') return 'Исправить отчёт';
    if (item.completionGeo?.verified === true || item.status === 'waitingForReport') return 'Составить отчёт';
    return 'Завершить задачу';
  };

  return (
    <TaskCard task={item} isPending={status === 'arrivalPending' || status === 'completionGeoPending' || status === 'reportPending'}>
      <View style={styles.statusContainer}>
        <Text style={[styles.statusText, { color: statusConfig.color }]}>
          {statusConfig.text}
        </Text>
      </View>

      {canConfirmArrival && (
        <TouchableOpacity
          style={[styles.blueButton, isLoading && styles.blueButtonDisabled]}
          onPress={() => onConfirmLocation(item)}
          disabled={isLoading}
        >
          <Text style={styles.blueButtonText}>
            {isLoading ? "Проверка..." : "Подтвердить прибытие"}
          </Text>
        </TouchableOpacity>
      )}

      {showCompleteButton && (
        <TouchableOpacity
          style={[styles.completeButton, isLoading && styles.completeButtonDisabled]}
          onPress={() => handleCompletePress(item)}
          disabled={isLoading}
        >
          <Text style={styles.completeButtonText}>
            {isLoading ? "Проверка..." : getCompleteButtonText()}
          </Text>
        </TouchableOpacity>
      )}

      {item.report?.status === 'rejected' && (
        <View style={styles.rejectionContainer}>
          <Text style={styles.rejectionTitle}>Отчёт отклонён</Text>
          <Text style={styles.rejectionReason}>
            Причина: {item.report.rejectionReason || 'Не указана'}
          </Text>
          <Text style={styles.rejectionHint}>
            Нажмите "Исправить отчёт" для повторной отправки
          </Text>
        </View>
      )}
    </TaskCard>
  );
};

  return (
    <View style={styles.tabContainer}>
      <View style={styles.headerSection}>
        <Text style={styles.taskCountText}>
          Всего активных задач: {activeTasks.length}
        </Text>
      </View>
      
      <TaskList 
        tasks={activeTasks}
        renderTaskItem={renderTaskItem}
        emptyMessage="Нет активных задач"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  tabContainer: {
    flex: 1,
  },
  headerSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 5,
    paddingBottom: 20,
    backgroundColor: '#F4F7FB',
  },
  taskCountText: {
    fontSize: 14,
    color: '#8FA3BF',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 12,
    gap: 6,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '500',
  },
  blueButton: {
    backgroundColor: '#1F4E8C',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  blueButtonDisabled: {
    backgroundColor: '#8FA3BF',
    opacity: 0.7,
  },
  blueButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
completeButton: {
  backgroundColor: '#1F4E8C',  
  paddingVertical: 12,
  borderRadius: 8,
  alignItems: 'center',
  marginTop: 8,
},
completeButtonDisabled: {
  backgroundColor: '#8FA3BF',  
},
completeButtonText: {
  color: '#FFFFFF',
  fontSize: 14,
  fontWeight: '600',
},
  rejectionContainer: {
    backgroundColor: '#FFF3E0',
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#FFE0B2',
  },
  rejectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FF9800',
    marginBottom: 4,
  },
  rejectionReason: {
    fontSize: 12,
    color: '#E65100',
    marginBottom: 4,
  },
  rejectionHint: {
    fontSize: 11,
    color: '#8FA3BF',
  },
});

export default WorkerActiveTasksTab;