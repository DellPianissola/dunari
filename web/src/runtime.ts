import { notifications } from '@mantine/notifications';
import { configureCore } from '@dunari/core/runtime';

configureCore({
  apiUrl: '/api',
  notify: (title, message) => notifications.show({ title, message }),
});
