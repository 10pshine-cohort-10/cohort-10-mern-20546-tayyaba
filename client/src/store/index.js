import { configureStore } from '@reduxjs/toolkit';
import authReducer from './authSlice';
import notesReducer from './notesSlice';

export const createStore = (preloadedState) => configureStore({
  reducer: { auth: authReducer, notes: notesReducer },
  preloadedState,
});

export default createStore();
