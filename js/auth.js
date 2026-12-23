const USERS_KEY = 'pancongwarten-users';
const SESSION_KEY = 'pancongwarten-session';
const forms = {
  login: document.getElementById('login-form'),
  register: document.getElementById('register-form'),
  forgot: document.getElementById('forgot-form'),
};
const copy = {
  login: ['SELAMAT DATANG KEMBALI', 'Masuk ke akunmu', 'Masukkan email atau nomor HP untuk melanjutkan.'],
  register: ['GABUNG BERSAMA KAMI', 'Buat akun baru', 'Daftar supaya kamu bisa mulai memesan menu favorit.'],
  forgot: ['ATUR ULANG AKUN', 'Buat password baru', 'Gunakan email atau nomor HP yang terdaftar.'],
};
const notice = document.getElementById('notice');

function readUsers() {
  try {
    const data = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}
function writeUsers(users) {
  try { localStorage.setItem(USERS_KEY, JSON.stringify(users)); return true; }
  catch { showNotice('Penyimpanan browser tidak tersedia. Coba gunakan browser lain.', 'error'); return false; }
}
function normalize(value) { return value.trim().toLowerCase(); }
function findUser(users, identity) {
  const key = normalize(identity);
  return users.find(user => normalize(user.email || '') === key || normalize(user.phone || '') === key);
}
function splitIdentity(identity) {
  const value = identity.trim();
  if (value.includes('@')) return { email: normalize(value), phone: '' };
  return { email: '', phone: value.replace(/[\s()-]/g, '') };
}
function showNotice(message, type = 'error') {
  notice.textContent = message;
  notice.className = `notice ${type}`;
  notice.hidden = false;
}
function clearNotice() { notice.hidden = true; notice.textContent = ''; }
function setView(view) {
  Object.entries(forms).forEach(([name, form]) => { form.hidden = name !== view; });
  const [kicker, title, description] = copy[view];
  document.getElementById('form-kicker').textContent = kicker;
  document.getElementById('form-title').textContent = title;
  document.getElementById('form-description').textContent = description;
  clearNotice();
}
document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
document.querySelectorAll('[data-toggle]').forEach(button => button.addEventListener('click', () => {
  const input = document.getElementById(button.dataset.toggle);
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  button.textContent = show ? 'Sembunyikan' : 'Lihat';
}));

forms.login.addEventListener('submit', event => {
  event.preventDefault(); clearNotice();
  const identity = forms.login.elements.identity.value;
  const password = forms.login.elements.password.value;
  const user = findUser(readUsers(), identity);
  if (!user || user.password !== password) {
    showNotice('Email/nomor HP atau password belum sesuai. Periksa kembali atau buat akun baru.');
    return;
  }
  localStorage.setItem(SESSION_KEY, JSON.stringify({ identity: user.email || user.phone, name: user.name, loggedInAt: Date.now() }));
  window.location.href = 'index.html';
});

forms.register.addEventListener('submit', event => {
  event.preventDefault(); clearNotice();
  const name = forms.register.elements.name.value.trim();
  const identity = forms.register.elements.identity.value.trim();
  const password = forms.register.elements.password.value;
  const confirm = forms.register.elements.confirm.value;
  if (password.length < 6) return showNotice('Password harus terdiri dari minimal 6 karakter.');
  if (password !== confirm) return showNotice('Konfirmasi password belum sama.');
  if (identity.includes('@') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identity)) return showNotice('Format email belum benar.');
  if (!identity.includes('@') && !/^[+\d][\d\s()-]{7,17}$/.test(identity)) return showNotice('Masukkan email yang valid atau nomor HP minimal 8 digit.');
  const users = readUsers();
  if (findUser(users, identity)) return showNotice('Email atau nomor HP ini sudah terdaftar. Silakan masuk.');
  const contact = splitIdentity(identity);
  users.push({ name, ...contact, password, createdAt: new Date().toISOString() });
  if (!writeUsers(users)) return;
  forms.register.reset();
  setView('login');
  forms.login.elements.identity.value = identity;
  showNotice('Akun berhasil dibuat. Silakan masuk dengan akun kamu.', 'success');
});

forms.forgot.addEventListener('submit', event => {
  event.preventDefault(); clearNotice();
  const identity = forms.forgot.elements.identity.value;
  const password = forms.forgot.elements.password.value;
  const confirm = forms.forgot.elements.confirm.value;
  if (password.length < 6) return showNotice('Password baru minimal 6 karakter.');
  if (password !== confirm) return showNotice('Konfirmasi password belum sama.');
  const users = readUsers();
  const user = findUser(users, identity);
  if (!user) return showNotice('Akun tidak ditemukan pada browser ini. Periksa kembali email atau nomor HP.');
  user.password = password;
  if (!writeUsers(users)) return;
  forms.forgot.reset();
  setView('login');
  forms.login.elements.identity.value = identity;
  showNotice('Password berhasil diubah. Silakan masuk kembali.', 'success');
});

if (localStorage.getItem(SESSION_KEY)) window.location.replace('index.html');
