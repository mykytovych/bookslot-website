import { $, api, initPage, onSubmit, showMessage } from './common.js';

const user = await initPage({ needsUser: true });
const message = $('#message');
const profileForm = $('#profile-form');
const photoForm = $('#photo-form');

function showPhoto(photoUrl) {
  $('#photo').src = photoUrl ?? '/avatar.svg';
  $('#delete-photo').hidden = !photoUrl;
}

for (const name of ['name', 'phone', 'email']) profileForm.elements[name].value = user[name];
showPhoto(user.photoUrl);

onSubmit(profileForm, message, async (data) => {
  await api('PATCH', '/profile', Object.fromEntries(data));
  showMessage(message, 'The profile was saved', 'success');
});

onSubmit(photoForm, message, async (data) => {
  if (data.get('photo').size === 0) throw Object.assign(new Error('Choose a photo'), { details: [] });
  const { photoUrl } = await api('PUT', '/profile/photo', data);
  photoForm.reset();
  showPhoto(photoUrl);
  showMessage(message, 'The photo was saved', 'success');
});

$('#delete-photo').addEventListener('click', async () => {
  try {
    await api('DELETE', '/profile/photo');
    showPhoto(null);
    showMessage(message, 'The photo was deleted', 'success');
  } catch (error) {
    showMessage(message, error.message);
  }
});
