import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { acceptInvitation, errorMessage } from '../api/client';
import { AppButton, Field, Notice } from '../components/ui';
import { colors } from '../theme';
import { validateCredentials } from '../utils/validation';

export function LoginScreen({
  onLogin,
  busy,
  error,
}: {
  onLogin: (email: string, password: string) => Promise<void>;
  busy: boolean;
  error: string;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validation, setValidation] = useState('');
  const [inviting, setInviting] = useState(false);
  const [token, setToken] = useState('');
  const [info, setInfo] = useState('');
  const [working, setWorking] = useState(false);

  async function acceptInvite() {
    const normalizedEmail = email.trim().toLowerCase();
    const invalid = validateCredentials(normalizedEmail, password);
    if (invalid || token.trim().length < 20) {
      setValidation(invalid || 'Enter the invitation code you received.');
      return;
    }
    setValidation('');
    setWorking(true);
    try {
      await acceptInvitation({ token: token.trim(), email: normalizedEmail, password });
      setInfo('Account created. You can sign in now.');
      setInviting(false);
      setToken('');
    } catch (reason) {
      setValidation(errorMessage(reason));
    } finally {
      setWorking(false);
    }
  }

  function submit() {
    const normalizedEmail = email.trim().toLowerCase();
    const error = validateCredentials(normalizedEmail, password);
    if (error) {
      setValidation(error);
      return;
    }
    setValidation('');
    void onLogin(normalizedEmail, password);
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
      <View style={styles.card}>
        <View style={styles.mark}>
          <Text style={styles.markText}>PF</Text>
        </View>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>Sign in to PropertyFlow.</Text>
        {validation || error ? <Notice message={validation || error} /> : null}
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="name@example.com"
          keyboardType="email-address"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          placeholder="Enter your password"
          secureTextEntry
        />
        {info ? <Notice message={info} tone="success" /> : null}
        {inviting ? (
          <Field label="Invitation code" value={token} onChangeText={setToken} placeholder="Paste your code" />
        ) : null}
        <AppButton
          title={inviting ? 'Create account' : 'Sign in'}
          onPress={inviting ? () => void acceptInvite() : submit}
          disabled={busy || working}
          style={styles.submit}
        />
        <AppButton
          title={inviting ? 'Back to sign in' : 'I have an invitation'}
          secondary
          onPress={() => {
            setInviting(!inviting);
            setValidation('');
            setInfo('');
          }}
        />
        <Text style={styles.footer}>PropertyFlow</Text>
      </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  card: {
    padding: 22,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    gap: 15,
    shadowColor: '#172B4D',
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
  },
  mark: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardBlue,
  },
  markText: { fontSize: 18, color: colors.primary, fontWeight: '800' },
  title: { marginTop: 5, fontSize: 25, color: colors.text, fontWeight: '700' },
  subtitle: { marginTop: -9, color: colors.muted, fontSize: 14, lineHeight: 20 },
  submit: { marginTop: 5 },
  footer: { marginTop: 5, textAlign: 'center', color: colors.muted, fontSize: 12 },
});
