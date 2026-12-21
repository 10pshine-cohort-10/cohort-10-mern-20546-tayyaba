import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { authApi, userApi } from '../api';

const toPayload = (err) => ({ message: err.message, details: err.details, status: err.status });

export const fetchCurrentUser = createAsyncThunk('auth/me', async (_, { rejectWithValue }) => {
  try {
    return (await authApi.me()).user;
  } catch (err) {
    return rejectWithValue(toPayload(err));
  }
});

export const login = createAsyncThunk('auth/login', async (credentials, { rejectWithValue }) => {
  try {
    return (await authApi.login(credentials)).user;
  } catch (err) {
    return rejectWithValue(toPayload(err));
  }
});

export const register = createAsyncThunk('auth/register', async (data, { rejectWithValue }) => {
  try {
    return (await authApi.register(data)).user;
  } catch (err) {
    return rejectWithValue(toPayload(err));
  }
});

export const logout = createAsyncThunk('auth/logout', async () => {
  await authApi.logout().catch(() => null);
});

export const updateProfile = createAsyncThunk('auth/updateProfile', async (changes, { rejectWithValue }) => {
  try {
    return (await userApi.update(changes)).user;
  } catch (err) {
    return rejectWithValue(toPayload(err));
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState: { user: null, status: 'idle', submitting: false, error: null },
  reducers: {
    clearAuthError: (state) => { state.error = null; },
    sessionExpired: (state) => { state.user = null; state.status = 'guest'; },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCurrentUser.pending, (state) => { state.status = 'loading'; })
      .addCase(fetchCurrentUser.fulfilled, (state, { payload }) => { state.user = payload; state.status = 'authenticated'; })
      .addCase(fetchCurrentUser.rejected, (state) => { state.user = null; state.status = 'guest'; })
      .addCase(logout.fulfilled, (state) => { state.user = null; state.status = 'guest'; })
      .addCase(updateProfile.fulfilled, (state, { payload }) => { state.user = payload; });

    for (const thunk of [login, register]) {
      builder
        .addCase(thunk.pending, (state) => { state.submitting = true; state.error = null; })
        .addCase(thunk.fulfilled, (state, { payload }) => {
          state.submitting = false;
          state.user = payload;
          state.status = 'authenticated';
        })
        .addCase(thunk.rejected, (state, { payload, error }) => {
          state.submitting = false;
          state.error = payload || { message: error.message };
        });
    }
  },
});

export const { clearAuthError, sessionExpired } = authSlice.actions;
export default authSlice.reducer;
