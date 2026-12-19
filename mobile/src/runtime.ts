import { Alert } from 'react-native';
import { configureCore } from '@dunari/core/runtime';

const apiUrl = process.env.EXPO_PUBLIC_API_URL;
if (!apiUrl) {
  throw new Error('EXPO_PUBLIC_API_URL não definido (mobile/.env.local).');
}

configureCore({
  apiUrl,
  notify: (title, message) => Alert.alert(title, message),
});
