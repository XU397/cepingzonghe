import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { getDefaultTimers } from '@bun/mapping';

const AppContext = createContext({
  currentUser: { studentName: '模拟考生' },
  batchCode: '演示',
  examNo: 'E001',
  isAuthenticated: true,
});
export default AppContext;
export const useAppContext = () => useContext(AppContext);
export const useLoginPageConfig = () => ({ logo: {} });
export const formatTimestamp = date => date.toISOString();
const localOnly = async () => true;
const submission = {
  submit: localOnly,
  submitOnTimeout: localOnly,
  isSubmitting: false,
  clearError: () => {},
};
export const usePageSubmission = () => submission;

// 计时视图与任务页共用生命周期。跨题不重置计时，离开任务后清理。
export function useTimer(type, { onTimeout }) {
  const [remaining, setRemaining] = useState(() => getDefaultTimers()[type]);
  const callback = useRef(onTimeout);
  callback.current = onTimeout;
  useEffect(() => {
    const deadline = Date.now() + getDefaultTimers()[type] * 1000;
    const id = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0) {
        clearInterval(id);
        callback.current?.();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [type]);
  return { remaining };
}
