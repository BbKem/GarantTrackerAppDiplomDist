import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import WorkerSelector from '../common/WorkerSelector';
import TaskList from '../common/TaskList';
import TaskCard from '../common/TaskCard';

const ActiveTasksTab = ({ tasks, selectedWorker, workers, setSelectedWorker, pendingConfirmations, workersLoading = false }) => {

  const activeTasks = tasks.filter(t => t.assignedTo === selectedWorker && !t.completed);

 const getTaskStatus = (task) => {
  const hasPendingArrival = pendingConfirmations?.some(
    p => p.taskId === task.id && p.type === 'arrival' && p.status === 'pending'
  );
  const hasPendingCompletion = pendingConfirmations?.some(
    p => p.taskId === task.id && p.type === 'completion' && p.status === 'pending'
  );
  
  // 👇 НОВАЯ ПРОВЕРКА ДЛЯ ОТЧЁТОВ
  if (task.status === 'reportPending') return 'reportPending';
  
  if (hasPendingArrival || hasPendingCompletion) return 'pending';
  if (task.isOnSite) return 'onSite';
  return 'offSite';
};

 const getStatusConfig = (status) => {
  switch (status) {
    case 'pending': return { text: 'На проверке', color: '#FF9800' };
    case 'onSite': return { text: 'На месте', color: '#4CAF50' };
    case 'reportPending': return { text: 'Отчёт на проверке', color: '#FF9800' }; // 👈 НОВЫЙ СТАТУС
    default: return { text: 'Не подтверждено', color: '#FF6B6B' };
  }
};

  const renderTaskItem = ({ item }) => {
  const status = getTaskStatus(item);
  const statusConfig = getStatusConfig(status);
  const isPending = status === 'pending';
  const isReportPending = status === 'reportPending';

  return (
    <TaskCard task={item} isPending={isPending || isReportPending}>
      <View style={styles.statusContainer}>
        <Text style={styles.statusIcon}>{statusConfig.icon}</Text>
        <Text style={[styles.statusText, { color: statusConfig.color }]}>{statusConfig.text}</Text>
      </View>
      {item.lastChecked && !isPending && !isReportPending && (
        <View style={styles.lastCheckedContainer}>
          <Text style={styles.lastChecked}>Последняя проверка: {new Date(item.lastChecked).toLocaleString()}</Text>
        </View>
      )}
    </TaskCard>
  );
};

  return (
    <View style={styles.tabContainer}> {/* ❌ УБРАН key={refreshKey} */}
      <WorkerSelector
        selectedWorker={selectedWorker}
        workers={workers}
        setSelectedWorker={setSelectedWorker}
        workersLoading={workersLoading} // ✅ Передали состояние загрузки
      />
      <View style={styles.headerSection}>
        <Text style={styles.taskCountText}>Всего активных задач: {activeTasks.length}</Text>
      </View>
      <TaskList
        tasks={activeTasks}
        renderTaskItem={renderTaskItem}
        emptyMessage="Нет активных задач"
        extraData={pendingConfirmations} // ✅ Ключевая правка для мгновенного обновления статусов
      />
    </View>
  );
};

const styles = StyleSheet.create({
  tabContainer: { flex: 1 },
  headerSection: { flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center', paddingHorizontal: 0, paddingBottom: 12, backgroundColor: '#F4F7FB' },
  taskCountText: { fontSize: 14, color: '#8FA3BF' },
  statusContainer: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 6 },
  statusIcon: { fontSize: 14 },
  statusText: { fontSize: 13, fontWeight: '500' },
  lastCheckedContainer: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 4 },
  lastCheckedIcon: { fontSize: 11 },
  lastChecked: { fontSize: 11, color: '#8FA3BF' },
});

export default ActiveTasksTab;