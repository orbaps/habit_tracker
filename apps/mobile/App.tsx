import { StatusBar } from 'expo-status-bar';
import * as Calendar from 'expo-calendar';
import * as AuthSession from 'expo-auth-session';
import Constants from 'expo-constants';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { signInWithCredential } from 'firebase/auth';

import { API_BASE_URL, apiRequest, authWithFirebaseIdToken } from './src/api';
import { firebaseReady, getFirebaseAuth, GoogleAuthProvider } from './src/firebase';

type Tab = 'Home' | 'Habits' | 'Projects' | 'Support' | 'Settings';

type Habit = {
  id: number;
  name: string;
  streak: number;
  reminder_time: string;
  reminder_duration_minutes: number;
  description: string;
};

type Project = {
  id: number;
  title: string;
  progress: number;
  summary: string;
};

type SupportResult = {
  answer: string;
  citations: Array<{ source: string; excerpt: string; section: string; score: number }>;
};

const theme = {
  bg: '#08090d',
  card: 'rgba(255,255,255,0.08)',
  border: 'rgba(255,255,255,0.2)',
  text: '#F7FAFF',
  muted: '#A4ADC0',
  acid: '#C1FF2F',
};

const tabs: Tab[] = ['Home', 'Habits', 'Projects', 'Support', 'Settings'];

export default function App() {
  const [apiToken, setApiToken] = useState('');
  const [tab, setTab] = useState<Tab>('Home');
  const [habits, setHabits] = useState<Habit[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [habitName, setHabitName] = useState('');
  const [habitTime, setHabitTime] = useState('09:00');
  const [habitDuration, setHabitDuration] = useState('45');
  const [projectTitle, setProjectTitle] = useState('');
  const [supportQ, setSupportQ] = useState('How does reminder sync work across app + calendar?');
  const [supportRes, setSupportRes] = useState<SupportResult | null>(null);
  const [status, setStatus] = useState('');

  const redirectUri = useMemo(() => AuthSession.makeRedirectUri({ scheme: 'forgehabitos' }), []);

  const loadData = useCallback(async (token: string) => {
    const [habitData, projectData] = await Promise.all([
      apiRequest<Habit[]>('/api/habits', 'GET', token),
      apiRequest<Project[]>('/api/projects', 'GET', token),
    ]);
    setHabits(habitData);
    setProjects(projectData);
  }, []);

  async function signInGoogle() {
    try {
      const clientId = (Constants.expoConfig?.extra?.googleExpoClientId as string | undefined) || '';
      if (!clientId || !firebaseReady()) {
        throw new Error('Google/Firebase mobile config missing');
      }

      const nonce = `${Date.now()}`;
      const authRequest = new AuthSession.AuthRequest({
        clientId,
        redirectUri,
        responseType: AuthSession.ResponseType.IdToken,
        scopes: ['openid', 'profile', 'email'],
        extraParams: { nonce },
      });
      const discovery = {
        authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
      };

      const authResult = await authRequest.promptAsync(discovery);
      if (
        authResult.type !== 'success' ||
        !('params' in authResult) ||
        !authResult.params?.id_token
      ) {
        throw new Error('Google login was cancelled or failed.');
      }

      const auth = getFirebaseAuth();
      const credential = GoogleAuthProvider.credential(authResult.params.id_token);
      const firebaseSession = await signInWithCredential(auth, credential);
      const firebaseIdToken = await firebaseSession.user.getIdToken();

      const backendAuth = await authWithFirebaseIdToken(firebaseIdToken);
      setApiToken(backendAuth.api_token);
      await loadData(backendAuth.api_token);
      setStatus('Signed in with Google');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setStatus(`${message}. Falling back to dev token...`);
      await signInDev();
    }
  }

  async function signInDev() {
    const backendAuth = await authWithFirebaseIdToken('dev:mobile-user:mobile@forge.app:Mobile Founder');
    setApiToken(backendAuth.api_token);
    await loadData(backendAuth.api_token);
    setStatus('Signed in using dev auth token');
  }

  async function createHabit() {
    if (!apiToken || !habitName.trim()) return;
    await apiRequest('/api/habits', 'POST', apiToken, {
      name: habitName,
      description: 'Created from mobile app',
      cadence: 'daily',
      reminder_time: habitTime,
      reminder_duration_minutes: Number(habitDuration) || 45,
    });
    setHabitName('');
    await loadData(apiToken);
  }

  async function createProject() {
    if (!apiToken || !projectTitle.trim()) return;
    await apiRequest('/api/projects', 'POST', apiToken, {
      title: projectTitle,
      summary: 'Created from mobile app',
      status: 'active',
      progress: 0,
      due_date: '',
    });
    setProjectTitle('');
    await loadData(apiToken);
  }

  async function checkIn(habit: Habit) {
    if (!apiToken) return;
    await apiRequest(`/api/habits/${habit.id}/check-in`, 'POST', apiToken, { note: 'Completed from mobile app' });
    await loadData(apiToken);
  }

  async function syncCalendar(habit: Habit) {
    if (!apiToken) return;
    await apiRequest(`/api/habits/${habit.id}/sync-calendar`, 'POST', apiToken, { timezone: 'Asia/Kolkata' });
    setStatus(`Synced ${habit.name} to Google Calendar`);
  }

  async function addLocalReminder(habit: Habit) {
    const { status: permission } = await Calendar.requestCalendarPermissionsAsync();
    if (permission !== 'granted') {
      setStatus('Calendar permission denied');
      return;
    }

    const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
    const target = calendars.find((c) => c.allowsModifications) || calendars[0];
    if (!target) {
      setStatus('No writable calendar found');
      return;
    }

    const [hour, minute] = habit.reminder_time.split(':').map((v) => Number(v));
    const start = new Date();
    start.setHours(hour || 9, minute || 0, 0, 0);
    const end = new Date(start.getTime() + habit.reminder_duration_minutes * 60 * 1000);

    await Calendar.createEventAsync(target.id, {
      title: `Habit: ${habit.name}`,
      startDate: start,
      endDate: end,
      notes: 'Forge local reminder mirror',
    });

    setStatus(`Local reminder created for ${habit.name}`);
  }

  async function askSupport() {
    if (!supportQ.trim()) return;
    const result = await apiRequest<SupportResult>('/api/support/ask', 'POST', apiToken || undefined, {
      question: supportQ,
    });
    setSupportRes(result);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.brand}>FORGE HABIT OS</Text>
        <Text style={styles.title}>Premium Execution System</Text>
        <Text style={styles.subtitle}>One sync layer for habits, goals, extension insights, and support intelligence.</Text>

        {!apiToken ? (
          <Card title="Authentication">
            <Text style={styles.muted}>OAuth redirect URI: {redirectUri}</Text>
            <PrimaryButton label="Continue with Google" onPress={signInGoogle} />
            <MiniButton label="Use Dev Login" onPress={signInDev} />
          </Card>
        ) : (
          <>
            <View style={styles.tabRow}>
              {tabs.map((item) => (
                <Pressable
                  key={item}
                  style={[styles.tabBtn, tab === item ? styles.tabBtnActive : null]}
                  onPress={() => setTab(item)}
                >
                  <Text style={[styles.tabText, tab === item ? styles.tabTextActive : null]}>{item}</Text>
                </Pressable>
              ))}
            </View>

            {tab === 'Home' ? (
              <Card title="Home Dashboard">
                <Text style={styles.itemTitle}>Habits: {habits.length}</Text>
                <Text style={styles.itemTitle}>Projects: {projects.length}</Text>
                <Text style={styles.muted}>Backend: {API_BASE_URL}</Text>
                <Text style={styles.muted}>Store publishing: Expo EAS preview + production profiles.</Text>
              </Card>
            ) : null}

            {tab === 'Habits' ? (
              <Card title="Habits">
                <TextInput
                  style={styles.input}
                  value={habitName}
                  onChangeText={setHabitName}
                  placeholder="Habit name"
                  placeholderTextColor={theme.muted}
                />
                <View style={styles.splitRow}>
                  <TextInput
                    style={[styles.input, styles.half]}
                    value={habitTime}
                    onChangeText={setHabitTime}
                    placeholder="09:00"
                    placeholderTextColor={theme.muted}
                  />
                  <TextInput
                    style={[styles.input, styles.half]}
                    value={habitDuration}
                    onChangeText={setHabitDuration}
                    keyboardType="number-pad"
                    placeholder="45 min"
                    placeholderTextColor={theme.muted}
                  />
                </View>
                <PrimaryButton label="Add Habit" onPress={createHabit} />
                {habits.map((habit) => (
                  <View key={habit.id} style={styles.itemRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{habit.name}</Text>
                      <Text style={styles.muted}>
                        Streak {habit.streak} | {habit.reminder_time} | {habit.reminder_duration_minutes}m
                      </Text>
                    </View>
                    <View style={styles.itemActions}>
                      <MiniButton label="Done" onPress={() => checkIn(habit)} />
                      <MiniButton label="Google" onPress={() => syncCalendar(habit)} />
                      <MiniButton label="Local" onPress={() => addLocalReminder(habit)} />
                    </View>
                  </View>
                ))}
              </Card>
            ) : null}

            {tab === 'Projects' ? (
              <Card title="Projects">
                <TextInput
                  style={styles.input}
                  value={projectTitle}
                  onChangeText={setProjectTitle}
                  placeholder="Create project goal"
                  placeholderTextColor={theme.muted}
                />
                <PrimaryButton label="Add Project" onPress={createProject} />
                {projects.map((project) => (
                  <View key={project.id} style={styles.itemRow}>
                    <Text style={styles.itemTitle}>{project.title}</Text>
                    <Text style={styles.muted}>{project.progress}%</Text>
                  </View>
                ))}
              </Card>
            ) : null}

            {tab === 'Support' ? (
              <Card title="AI Support Agent">
                <TextInput
                  style={[styles.input, { minHeight: 90 }]}
                  multiline
                  value={supportQ}
                  onChangeText={setSupportQ}
                  placeholder="Ask support question"
                  placeholderTextColor={theme.muted}
                />
                <PrimaryButton label="Ask" onPress={askSupport} />
                {supportRes ? (
                  <View style={{ gap: 6 }}>
                    <Text style={styles.itemTitle}>{supportRes.answer}</Text>
                    {supportRes.citations.map((c, index) => (
                      <Text key={`${c.source}-${index}`} style={styles.muted}>
                        {c.source} [{c.section}] ({c.score}): {c.excerpt}
                      </Text>
                    ))}
                  </View>
                ) : null}
              </Card>
            ) : null}

            {tab === 'Settings' ? (
              <Card title="Settings">
                <Text style={styles.muted}>Google Calendar sync is managed by backend OAuth exchange endpoints.</Text>
                <Text style={styles.muted}>Timezone fallback: Asia/Kolkata</Text>
                <Text style={styles.muted}>Build target: iOS + Android via Expo EAS</Text>
              </Card>
            ) : null}
          </>
        )}

        {status ? <Text style={styles.status}>{status}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}

function PrimaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable style={styles.primaryBtn} onPress={onPress}>
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  );
}

function MiniButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable style={styles.miniBtn} onPress={onPress}>
      <Text style={styles.miniText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  container: { flex: 1 },
  content: { padding: 20, gap: 14 },
  brand: { color: theme.acid, fontWeight: '800', letterSpacing: 1.2, marginTop: 8 },
  title: { color: theme.text, fontSize: 30, fontWeight: '800', marginTop: 6 },
  subtitle: { color: theme.muted, marginTop: 6, marginBottom: 10 },
  card: {
    backgroundColor: theme.card,
    borderColor: theme.border,
    borderWidth: 1,
    borderRadius: 22,
    padding: 14,
    gap: 10,
  },
  cardTitle: { color: theme.text, fontSize: 18, fontWeight: '700' },
  input: {
    backgroundColor: 'rgba(3,3,5,0.5)',
    borderColor: theme.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    color: theme.text,
  },
  splitRow: { flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
  primaryBtn: {
    backgroundColor: theme.acid,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryText: { color: '#060a00', fontWeight: '800' },
  muted: { color: theme.muted },
  itemRow: {
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 12,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  itemTitle: { color: theme.text, fontWeight: '700' },
  itemActions: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  miniBtn: {
    borderColor: theme.border,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  miniText: { color: theme.text, fontSize: 12, fontWeight: '600' },
  tabRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tabBtn: {
    borderColor: theme.border,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  tabBtnActive: { backgroundColor: theme.acid, borderColor: theme.acid },
  tabText: { color: theme.text, fontWeight: '600' },
  tabTextActive: { color: '#061000' },
  status: { color: theme.muted, marginBottom: 30 },
});
