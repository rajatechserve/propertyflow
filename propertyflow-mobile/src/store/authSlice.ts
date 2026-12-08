import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { User } from '../types';

type AuthState = {
  accessToken: string | null;
  user: User | null;
};

const initialState: AuthState = {
  accessToken: null,
  user: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setSession: (state, action: PayloadAction<{ accessToken: string; user: User }>) => {
      state.accessToken = action.payload.accessToken;
      state.user = action.payload.user;
    },
    clearSession: (state) => {
      state.accessToken = null;
      state.user = null;
    },
  },
});

export const { clearSession, setSession } = authSlice.actions;
export default authSlice.reducer;
