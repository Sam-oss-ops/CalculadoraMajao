document.getElementById('year').textContent = new Date().getFullYear();

for (const button of document.querySelectorAll('[data-portal]')) {
  button.addEventListener('click', () => {
    window.location.assign('./login/index.html');
  });
}
