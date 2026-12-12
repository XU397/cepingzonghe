import { createContext, useContext } from 'react';
export const PreviewContext = createContext(null);
export const useG7BunContext = () => useContext(PreviewContext);
export const useTracePageStart = () => null;
