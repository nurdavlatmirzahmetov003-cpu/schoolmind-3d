const tabs = [...document.querySelectorAll('.auth-tab')];
const login = document.querySelector('#login-form');
const registration = document.querySelector('#register-form');
const demo = document.querySelector('#demo-button');
const heading = document.querySelector('#auth-title');
const next = new URLSearchParams(location.search).get('next');
const resumeQuery = next ? '?' + new URLSearchParams({next}) : '';
let pending = false;

function finishNavigation(data) {
  const target = data.redirect || '/';
  const fragment = target.startsWith('/labs/') && !target.includes('#') ? location.hash : '';
  location.replace(target + fragment);
}

function clearError(form) {
  form.querySelectorAll('[aria-invalid]').forEach(input => input.removeAttribute('aria-invalid'));
  const error = form.querySelector('.auth-error');
  error.hidden = true;
  error.textContent = '';
}

function showError(form, message, input) {
  const error = form.querySelector('.auth-error');
  error.textContent = message;
  error.hidden = false;
  if (input) {
    input.setAttribute('aria-invalid', 'true');
    input.focus();
  }
}

function selectTab(index) {
  if (pending) return;
  tabs.forEach((tab, position) => {
    tab.setAttribute('aria-selected', String(position === index));
    tab.tabIndex = position === index ? 0 : -1;
  });
  login.hidden = index !== 0;
  registration.hidden = index !== 1;
  heading.textContent = index ? 'Есептік жазба ашу' : 'Академияға кіру';
  document.title = (index ? 'Тіркелу' : 'Кіру') + ' · CyberQuest';
  clearError(login);
  clearError(registration);
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectTab(index));
  tab.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - index;
    selectTab(next);
    tabs[next].focus();
  });
});

document.querySelectorAll('[data-reveal]').forEach(button => {
  button.addEventListener('click', () => {
    const input = document.getElementById(button.dataset.reveal);
    const reveal = input.type === 'password';
    input.type = reveal ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(reveal));
    button.setAttribute('aria-label', reveal ? 'Құпиясөзді жасыру' : 'Құпиясөзді көрсету');
  });
});

function validate(form) {
  const email = form.elements.email;
  if (!email.value.trim() || !email.validity.valid) {
    showError(form, 'E-mail мекенжайын дұрыс енгізіңіз.', email);
    return false;
  }
  const password = form.elements.password;
  if (!password.value) {
    showError(form, 'Құпиясөзді енгізіңіз.', password);
    return false;
  }
  if (form === registration) {
    const name = form.elements.name;
    if (name.value.trim().length < 2) {
      showError(form, 'Атыңызды енгізіңіз. Кемінде 2 таңба керек.', name);
      return false;
    }
    if (password.value.length < 15) {
      showError(form, 'Құпиясөз кемінде 15 таңбадан тұруы керек.', password);
      return false;
    }
    if (password.value !== form.elements.confirm.value) {
      showError(form, 'Құпиясөздер сәйкес келмейді.', form.elements.confirm);
      return false;
    }
  }
  return true;
}

async function submit(path, values, button, form) {
  if (pending) return;
  pending = true;
  button.setAttribute('aria-busy', 'true');
  document.querySelectorAll('button').forEach(control => { control.disabled = true; });
  try {
    const response = await fetch('/api/auth/' + path + resumeQuery, {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(values)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Өрістерді дұрыс толтырыңыз.');
    try { localStorage.removeItem('cyberquest-preferences-v2'); } catch {}
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel('cyberquest-auth');
      channel.postMessage('changed');
      channel.close();
    }
    finishNavigation(data);
  } catch (error) {
    const message = error instanceof TypeError ? 'Серверге қосылу мүмкін болмады. Қайта көріңіз.' : error.message;
    if (form) showError(form, message);
    else {
      document.querySelector('#demo-error').textContent = message;
      document.querySelector('#demo-error').hidden = false;
    }
  } finally {
    pending = false;
    button.removeAttribute('aria-busy');
    document.querySelectorAll('button').forEach(control => { control.disabled = false; });
  }
}

login.addEventListener('submit', event => {
  event.preventDefault();
  clearError(login);
  if (!validate(login)) return;
  void submit('login', {email: login.elements.email.value.trim(), password: login.elements.password.value,
                        remember: login.elements.remember.checked}, login.querySelector('[type=submit]'), login);
});
registration.addEventListener('submit', event => {
  event.preventDefault();
  clearError(registration);
  if (!validate(registration)) return;
  void submit('register', {name: registration.elements.name.value.trim(), email: registration.elements.email.value.trim(),
                           password: registration.elements.password.value}, registration.querySelector('[type=submit]'), registration);
});
demo.addEventListener('click', () => {
  document.querySelector('#demo-error').hidden = true;
  void submit('demo', {}, demo);
});
void fetch('/api/auth/status' + resumeQuery).then(response => response.json()).then(data => {
  if (data.authenticated) finishNavigation(data);
  document.querySelector('#legacy-note').hidden = !data.legacy_available;
}).catch(() => {});
