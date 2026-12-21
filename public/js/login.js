import { $, api, initPage, onSubmit, pageAfterLogin } from './common.js';

const user = await initPage();
if (user) location.replace(pageAfterLogin(user));

$('#other-form').search = location.search;
onSubmit($('#login-form'), $('#message'), async (data) => {
  location.href = pageAfterLogin(await api('POST', '/auth/login', Object.fromEntries(data)));
});
