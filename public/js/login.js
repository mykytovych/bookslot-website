import { $, api, homeOf, initPage, onSubmit } from './common.js';

const user = await initPage();
if (user) location.replace(homeOf(user));

onSubmit($('#login-form'), $('#message'), async (data) => {
  location.href = homeOf(await api('POST', '/auth/login', Object.fromEntries(data)));
});
