const form = document.querySelector('form');
const fields = form.querySelectorAll('input, textarea');
const notice = form.querySelector('[role="status"]');
const success = document.getElementById('contact-success');
let noticeTimer;

function validate(field) {
  let message = '';
  if (!field.value.trim()) {
    message = 'Completa este campo.';
  } else if (field.validity.typeMismatch) {
    message = 'Ingresa un correo electrónico válido.';
  }
  field.setAttribute('aria-invalid', String(Boolean(message)));
  document.getElementById(field.id + '-error').textContent = message;
}

form.addEventListener('input', event => {
  if (event.target.getAttribute('aria-invalid') === 'true') validate(event.target);
});

form.addEventListener('submit', event => {
  event.preventDefault();
  clearTimeout(noticeTimer);
  notice.replaceChildren();
  fields.forEach(validate);
  const invalid = form.querySelector('[aria-invalid="true"]');
  if (invalid) {
    invalid.focus();
    return;
  }
  notice.append(success.content.cloneNode(true));
  form.reset();
  noticeTimer = setTimeout(() => notice.replaceChildren(), 5000);
});
