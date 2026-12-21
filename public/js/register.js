import { $, api, homeOf, initPage, onSubmit } from './common.js';

const user = await initPage();
if (user) location.replace(homeOf(user));

onSubmit($('#register-form'), $('#message'), async (data) => {
  await api('POST', '/auth/register', Object.fromEntries(data));
  location.href = '/book';
});
