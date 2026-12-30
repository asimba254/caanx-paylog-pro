// CAANX — lightweight interactions, no framework required.
document.addEventListener('DOMContentLoaded', () => {
  const menuButton = document.querySelector('.menu-toggle');
  const navLinks = document.querySelector('.nav-links');

  // Accessible mobile navigation.
  if (menuButton && navLinks) {
    menuButton.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('open');
      menuButton.setAttribute('aria-expanded', String(isOpen));
      menuButton.setAttribute('aria-label', isOpen ? 'Close navigation' : 'Open navigation');
    });

    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('open');
        menuButton.setAttribute('aria-expanded', 'false');
        menuButton.setAttribute('aria-label', 'Open navigation');
      });
    });
  }

  // Reveal sections as they enter the viewport. Respect reduced-motion settings.
  const revealItems = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          currentObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' });
    revealItems.forEach(item => observer.observe(item));
  } else {
    revealItems.forEach(item => item.classList.add('is-visible'));
  }

  // Keep the footer year current while preserving the 2026 starting year.
  const yearEl = document.getElementById('year');
  if (yearEl) {
    const currentYear = new Date().getFullYear();
    yearEl.textContent = currentYear > 2026 ? `2026–${currentYear}` : '2026';
  }

  // Submit contact form directly to Web3Forms.
  const form = document.getElementById('contact-form');
  const feedback = document.getElementById('form-feedback');
  const submitButton = form ? form.querySelector('.form-submit') : null;

  if (form && feedback && submitButton) {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      feedback.classList.remove('error');

      if (!form.checkValidity()) {
        feedback.textContent = 'Please enter a valid name, email address and message (at least 10 characters).';
        feedback.classList.add('error');
        form.reportValidity();
        return;
      }

      const originalButtonHTML = submitButton.innerHTML;
      submitButton.disabled = true;
      submitButton.textContent = 'Sending...';
      feedback.textContent = 'Sending your enquiry...';

      try {
        const formData = new FormData(form);
        const response = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          body: formData,
          headers: { Accept: 'application/json' }
        });

        let result = null;
        try {
          result = await response.json();
        } catch {
          result = null;
        }

        if (response.ok && result && result.success) {
          feedback.textContent = 'Thank you. Your enquiry has been sent to CAANX.';
          form.reset();
        } else {
          feedback.textContent = (result && result.message) || 'Something went wrong. Please try again or email officialcaanx@gmail.com.';
          feedback.classList.add('error');
        }
      } catch (error) {
        feedback.textContent = 'Network error. Please check your connection or email officialcaanx@gmail.com.';
        feedback.classList.add('error');
      } finally {
        submitButton.disabled = false;
        submitButton.innerHTML = originalButtonHTML;
      }
    });
  }
});