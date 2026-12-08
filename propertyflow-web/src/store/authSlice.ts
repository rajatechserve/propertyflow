import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { TOKEN_KEY } from '../api/client';
import type { User } from '../types';

interface AuthState {
  token: string | null;
  user: User | null;
}

const initialState: AuthState = {
  token: window.sessionStorage.getItem(TOKEN_KEY),
  user: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setSession(state, action: PayloadAction<{ token: string; user: User }>) {
      state.token = action.payload.token;
      state.user = action.payload.user;
      window.sessionStorage.setItem(TOKEN_KEY, action.payload.token);
    },
    setUser(state, action: PayloadAction<User>) {
      state.user = action.payload;
    },
    clearSession(state) {
      state.token = null;
      state.user = null;
      window.sessionStorage.removeItem(TOKEN_KEY);
    },
  },
});

export const { setSession, setUser, clearSession } = authSlice.actions;
export default authSlice.reducer;
