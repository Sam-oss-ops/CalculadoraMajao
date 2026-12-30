const form = document.querySelector('form');
const password = document.getElementById('password');
const toggle = form.querySelector('button[type="button"]');
const statusMessage = form.querySelector('[role="status"]');

toggle.addEventListener('click', () => {
  const reveal = password.type === 'password';
  password.type = reveal ? 'text' : 'password';
  toggle.setAttribute('aria-label', reveal ? 'Ocultar contraseña' : 'Mostrar contraseña');
});

function validate(field) {
  let message = '';
  if (field.validity.valueMissing) {
    message = field === password ? 'Ingresa tu contraseña.' : 'Ingresa tu correo electrónico.';
  } else if (field.validity.typeMismatch) {
    message = 'Ingresa un correo electrónico válido.';
  }
  document.getElementById(field.id + '-error').textContent = message;
  field.setAttribute('aria-invalid', String(Boolean(message)));
}

form.addEventListener('input', event => {
  statusMessage.textContent = '';
  if (event.target.getAttribute('aria-invalid') === 'true') validate(event.target);
});

form.addEventListener('submit', event => {
  event.preventDefault();
  for (const field of form.querySelectorAll('input')) validate(field);
  const invalid = form.querySelector('[aria-invalid="true"]');
  if (invalid) {
    invalid.focus();
    return;
  }
  form.reset();
  if (password.type === 'text') toggle.click();
  statusMessage.textContent = 'La autenticación del portal se encuentra en preparación.';
});
