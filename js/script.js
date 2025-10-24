// Main JavaScript file for the packaging company website

document.addEventListener('DOMContentLoaded', function() {
    // Loading screen
    const loadingScreen = document.getElementById('loadingScreen');
    
    // Mobile navigation
    const hamburger = document.getElementById('hamburger');
    const navMenu = document.querySelector('.nav-menu');
    
    if (hamburger && navMenu) {
        hamburger.addEventListener('click', function() {
            hamburger.classList.toggle('active');
            navMenu.classList.toggle('active');
        });

        // Close menu when clicking on a link
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', function() {
                hamburger.classList.remove('active');
                navMenu.classList.remove('active');
            });
        });
    }

    // Smooth scrolling for navigation links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });

    // Tab switching functionality
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const targetTab = this.getAttribute('data-tab');
            
            // Remove active class from all tabs and contents
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            // Add active class to clicked tab and corresponding content
            this.classList.add('active');
            document.getElementById(targetTab + '-tab').classList.add('active');
        });
    });

    // Payment functionality
    let selectedService = null;
    let selectedPrice = 0;

    // Service selection handling
    const serviceOptions = document.querySelectorAll('input[name="service"]');
    serviceOptions.forEach(option => {
        option.addEventListener('change', function() {
            if (this.checked) {
                const serviceData = this.parentElement.getAttribute('data-service');
                const priceData = parseInt(this.parentElement.getAttribute('data-price'));
                
                selectedService = serviceData;
                selectedPrice = priceData;
                
                document.getElementById('selected-service').textContent = serviceData;
                document.getElementById('total-amount').textContent = priceData + ' ريال';
            }
        });
    });

    // Payment method selection
    const paymentMethods = document.querySelectorAll('input[name="payment-method"]');
    const cardForm = document.getElementById('card-form');
    const paypalForm = document.getElementById('paypal-form');

    paymentMethods.forEach(method => {
        method.addEventListener('change', function() {
            cardForm.style.display = 'none';
            paypalForm.style.display = 'none';
            
            if (this.value === 'visa') {
                cardForm.style.display = 'block';
            } else if (this.value === 'paypal') {
                paypalForm.style.display = 'block';
                initializePayPal();
            }
        });
    });

    // Quote form handling
    const quoteForm = document.getElementById('quoteForm');
    const successModal = document.getElementById('successModal');
    const closeModal = document.querySelector('.close');

    if (quoteForm) {
        quoteForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            // Show loading state
            const submitBtn = this.querySelector('.btn-submit');
            const btnText = submitBtn.querySelector('.btn-text');
            const btnLoading = submitBtn.querySelector('.btn-loading');
            
            btnText.style.display = 'none';
            btnLoading.style.display = 'inline-block';
            submitBtn.disabled = true;

            // Clear previous errors
            clearFormErrors();

            // Validate form
            if (!validateForm()) {
                resetSubmitButton(submitBtn, btnText, btnLoading);
                return;
            }

            try {
                // Create FormData object
                const formData = new FormData(this);
                
                // Send form data to server
                const response = await fetch('/api/quote', {
                    method: 'POST',
                    body: formData
                });

                const result = await response.json();

                if (result.ok) {
                    // Show success modal
                    showSuccessModal();
                    // Reset form
                    this.reset();
                } else {
                    throw new Error(result.error || 'حدث خطأ أثناء إرسال الطلب');
                }
            } catch (error) {
                console.error('Error submitting form:', error);
                showErrorMessage('حدث خطأ أثناء إرسال الطلب. يرجى المحاولة مرة أخرى.');
            } finally {
                resetSubmitButton(submitBtn, btnText, btnLoading);
            }
        });
    }

    // Modal functionality
    if (closeModal && successModal) {
        closeModal.addEventListener('click', function() {
            successModal.style.display = 'none';
        });

        window.addEventListener('click', function(e) {
            if (e.target === successModal) {
                successModal.style.display = 'none';
            }
        });
    }

    // Form validation functions
    function validateForm() {
        let isValid = true;
        
        // Required fields
        const requiredFields = ['name', 'email'];
        
        requiredFields.forEach(fieldName => {
            const field = document.getElementById(fieldName);
            if (!field.value.trim()) {
                showFieldError(field, 'هذا الحقل مطلوب');
                isValid = false;
            }
        });

        // Email validation
        const emailField = document.getElementById('email');
        if (emailField.value.trim() && !isValidEmail(emailField.value)) {
            showFieldError(emailField, 'يرجى إدخال بريد إلكتروني صحيح');
            isValid = false;
        }

        // File size validation
        const fileField = document.getElementById('attachment');
        if (fileField.files.length > 0) {
            const file = fileField.files[0];
            const maxSize = 10 * 1024 * 1024; // 10MB
            
            if (file.size > maxSize) {
                showFieldError(fileField, 'حجم الملف يجب أن يكون أقل من 10 ميجابايت');
                isValid = false;
            }
        }

        return isValid;
    }

    function isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    function showFieldError(field, message) {
        field.classList.add('error');
        
        // Remove existing error message
        const existingError = field.parentNode.querySelector('.error-message');
        if (existingError) {
            existingError.remove();
        }
        
        // Add new error message
        const errorElement = document.createElement('small');
        errorElement.className = 'error-message';
        errorElement.textContent = message;
        field.parentNode.appendChild(errorElement);
    }

    function clearFormErrors() {
        const errorFields = document.querySelectorAll('.error');
        errorFields.forEach(field => {
            field.classList.remove('error');
        });
        
        const errorMessages = document.querySelectorAll('.error-message');
        errorMessages.forEach(message => {
            message.remove();
        });
    }

    function showSuccessModal() {
        if (successModal) {
            successModal.style.display = 'block';
        }
    }

    function showErrorMessage(message) {
        // Create and show error notification
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error-notification';
        errorDiv.innerHTML = `
            <div style="
                position: fixed;
                top: 20px;
                right: 20px;
                background: #e74c3c;
                color: white;
                padding: 15px 20px;
                border-radius: 10px;
                box-shadow: 0 5px 15px rgba(0,0,0,0.2);
                z-index: 3000;
                max-width: 400px;
            ">
                <i class="fas fa-exclamation-triangle" style="margin-left: 10px;"></i>
                ${message}
            </div>
        `;
        
        document.body.appendChild(errorDiv);
        
        // Remove after 5 seconds
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.parentNode.removeChild(errorDiv);
            }
        }, 5000);
    }

    function resetSubmitButton(submitBtn, btnText, btnLoading) {
        btnText.style.display = 'inline-block';
        btnLoading.style.display = 'none';
        submitBtn.disabled = false;
    }

    // Scroll animations
    function animateOnScroll() {
        const elements = document.querySelectorAll('.service-card, .contact-item, .stat');
        
        elements.forEach(element => {
            const elementTop = element.getBoundingClientRect().top;
            const elementVisible = 150;
            
            if (elementTop < window.innerHeight - elementVisible) {
                element.style.opacity = '1';
                element.style.transform = 'translateY(0)';
            }
        });
    }

    // Initialize scroll animations
    const animatedElements = document.querySelectorAll('.service-card, .contact-item, .stat');
    animatedElements.forEach(element => {
        element.style.opacity = '0';
        element.style.transform = 'translateY(30px)';
        element.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
    });

    // Listen for scroll events
    window.addEventListener('scroll', animateOnScroll);
    
    // Run animation on load
    animateOnScroll();

    // Active navigation link highlighting
    function updateActiveNavLink() {
        const sections = document.querySelectorAll('section[id]');
        const navLinks = document.querySelectorAll('.nav-link');
        
        let current = '';
        
        sections.forEach(section => {
            const sectionTop = section.offsetTop - 100;
            const sectionHeight = section.clientHeight;
            
            if (window.scrollY >= sectionTop && window.scrollY < sectionTop + sectionHeight) {
                current = section.getAttribute('id');
            }
        });
        
        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${current}`) {
                link.classList.add('active');
            }
        });
    }

    window.addEventListener('scroll', updateActiveNavLink);

    // Form field focus effects
    const formInputs = document.querySelectorAll('input, select, textarea');
    formInputs.forEach(input => {
        input.addEventListener('focus', function() {
            this.parentNode.classList.add('focused');
        });
    });

    // File Upload Name Preview
    const fileInput = document.getElementById('attachment');
    if (fileInput) {
        fileInput.addEventListener('change', function() {
            const fileInfo = document.getElementById('file-info');
            if (this.files.length > 0) {
                const file = this.files[0];
                fileInfo.innerHTML = `<strong>الملف:</strong> ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`;
                fileInfo.style.display = 'block';
            } else {
                fileInfo.style.display = 'none';
            }
        });
    }

    // Remove duplicate - already handled above

    // Payment Form Submission (Visa only)
    const paymentForm = document.getElementById('paymentForm');
    if (paymentForm) {
        paymentForm.addEventListener('submit', e => {
            e.preventDefault();
            if (document.querySelector('input[name="payment_method"]:checked').value === 'visa') {
                handleFormSubmission(e);
            }
        });
    }

    // Generic Form Submission Handler
    async function handleFormSubmission(e) {
        e.preventDefault();
        const form = e.target;
        const endpoint = form.id === 'quoteForm' ? '/api/quote' : '/api/payment';
        const submitBtn = form.querySelector('button[type="submit"]');
        const originalHtml = submitBtn.innerHTML;
        
        if (form.id === 'paymentForm' && !validatePaymentForm()) return;

        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الإرسال...';
        submitBtn.disabled = true;

        try {
            const isJson = (endpoint === '/api/payment');
            const body = isJson ? JSON.stringify(getPaymentData()) : new FormData(form);
            const headers = isJson ? { 'Content-Type': 'application/json' } : {};

            const response = await fetch(endpoint, { method: 'POST', headers, body });
            const result = await response.json();

            if (result.success || result.ok) {
                const successMsg = isJson ? `تم الدفع بنجاح! رقم المعاملة: ${result.transaction_id}` : 'تم إرسال طلبك بنجاح!';
                showSuccessMessage(successMsg);
                form.reset();
                if(form.id === 'quoteForm') {
                    const fileInfo = document.getElementById('file-info');
                    if(fileInfo) fileInfo.style.display = 'none';
                }
            } else {
                showErrorMessage(result.message || result.error || 'حدث خطأ ما.');
            }
        } catch (error) {
            showErrorMessage('خطأ في الاتصال بالخادم.');
        } finally {
            submitBtn.innerHTML = originalHtml;
            submitBtn.disabled = false;
        }
    }

    function getPaymentData() {
        const serviceSelect = document.getElementById('service');
        return {
            service: serviceSelect.value,
            amount: serviceSelect.selectedOptions[0].dataset.price,
            currency: 'SAR',
            payment_method: 'visa',
            customer_name: document.getElementById('cardholder_name').value,
            customer_email: document.getElementById('email').value,
            card_number: document.getElementById('card_number').value,
            expiry_date: document.getElementById('expiry_date').value,
            cvv: document.getElementById('cvv').value
        };
    }

    // Payment Form Validation Logic
    function validatePaymentForm() {
        let isValid = true;
        const fields = ['service', 'cardholder_name', 'email', 'card_number', 'expiry_date', 'cvv'];
        fields.forEach(id => {
            const field = document.getElementById(id);
            if (!field.value.trim()) {
                showFieldError(field, 'هذا الحقل مطلوب');
                isValid = false;
            } else {
                clearFieldError(field);
            }
        });
        // Add more specific validation checks here if needed
        return isValid;
    }

    // --- UTILITY FUNCTIONS (MODALS & FIELD ERRORS) --- 

    function showFieldError(field, message) {
        const group = field.closest('.form-group');
        if (!group) return;
        field.classList.add('error');
        let errorEl = group.querySelector('.error-message');
        if (!errorEl) {
            errorEl = document.createElement('div');
            errorEl.className = 'error-message';
            group.appendChild(errorEl);
        }
        errorEl.textContent = message;
    }

    function clearFieldError(field) {
        const group = field.closest('.form-group');
        if (!group) return;
        field.classList.remove('error');
        const errorEl = group.querySelector('.error-message');
        if (errorEl) errorEl.remove();
    }

    function showSuccessMessage(message) {
        createModal('success', `<i class="fas fa-check-circle"></i><h3>نجاح</h3><p>${message}</p>`);
    }

    function showErrorMessage(message) {
        createModal('error', `<i class="fas fa-exclamation-circle"></i><h3>خطأ</h3><p>${message}</p>`);
    }

    function createModal(type, content) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `<div class="modal-content ${type}">${content}</div>`;
        document.body.appendChild(modal);
        setTimeout(() => modal.remove(), 4000);
    }

    // --- INPUT FORMATTING --- 

    const formatters = {
        'card_number': (val) => val.replace(/\D/g, '').substring(0, 16).replace(/(.{4})/g, '$1 ').trim(),
        'expiry_date': (val) => val.replace(/\D/g, '').substring(0, 4).replace(/(\d{2})/, '$1/').replace(/\/$/, ''),
        'cvv': (val) => val.replace(/\D/g, '').substring(0, 3)
    };
    Object.keys(formatters).forEach(id => {
        const input = document.getElementById(id);
        if (input) input.addEventListener('input', e => e.target.value = formatters[id](e.target.value));
    });

    // --- ANIMATIONS & EFFECTS --- 

    function animateCounters() {
        const counters = document.querySelectorAll('.stat-number');
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const counter = entry.target;
                    const target = +counter.getAttribute('data-count');
                    let current = 0;
                    const timer = setInterval(() => {
                        current += Math.ceil(target / 100);
                        if (current >= target) {
                            counter.textContent = target.toLocaleString();
                            clearInterval(timer);
                        } else {
                            counter.textContent = current.toLocaleString();
                        }
                    }, 20);
                    observer.unobserve(counter);
                }
            });
        }, { threshold: 0.5 });
        counters.forEach(c => observer.observe(c));
    }

    function handleHeaderScroll() {
        document.querySelector('.header').classList.toggle('scrolled', window.scrollY > 50);
    }

    function handleParallax() {
        const hero = document.querySelector('.hero');
        if (hero) hero.style.transform = `translateY(${window.pageYOffset * -0.3}px)`;
    }

    // Initialize Animations & Listeners
    animateCounters();
    window.addEventListener('scroll', handleHeaderScroll);
    window.addEventListener('scroll', handleParallax);

    // Hide Loading Screen - Force hide after DOM is ready
    if (loadingScreen) {
        // Hide immediately if already loaded
        if (document.readyState === 'complete') {
            setTimeout(() => loadingScreen.classList.add('hidden'), 300);
        } else {
            // Wait for load event
            window.addEventListener('load', () => {
                setTimeout(() => loadingScreen.classList.add('hidden'), 300);
            });
        }
        // Fallback - force hide after 3 seconds regardless
        setTimeout(() => {
            if (loadingScreen && !loadingScreen.classList.contains('hidden')) {
                loadingScreen.classList.add('hidden');
            }
        }, 3000);
    }
});

// --- PAYPAL INTEGRATION --- 

if (typeof paypal !== 'undefined') {
    paypal.Buttons({
        style: { layout: 'vertical', color: 'blue', shape: 'rect', label: 'paypal' },
        createOrder: (data, actions) => {
            const service = document.getElementById('service');
            if (!service.value) {
                alert('يرجى اختيار خدمة أولاً.');
                return Promise.reject(new Error('Service not selected'));
            }
            const amount = service.selectedOptions[0].dataset.price;
            return actions.order.create({ purchase_units: [{ amount: { value: amount, currency_code: 'SAR' } }] });
        },
        onApprove: (data, actions) => {
            return actions.order.capture().then(details => {
                const paymentData = {
                    service: document.getElementById('service').value,
                    amount: details.purchase_units[0].amount.value,
                    currency: 'SAR',
                    payment_method: 'paypal',
                    customer_name: `${details.payer.name.given_name} ${details.payer.name.surname}`,
                    customer_email: details.payer.email_address,
                    paypal_order_id: details.id
                };
                fetch('/api/payment', { 
                    method: 'POST', 
                    headers: { 'Content-Type': 'application/json' }, 
                    body: JSON.stringify(paymentData) 
                })
                .then(res => res.json())
                .then(result => {
                    if (result.success) {
                        alert(`تم الدفع بنجاح! رقم المعاملة: ${result.transaction_id}`);
                    } else {
                        alert('فشل الدفع.');
                    }
                });
            });
        },
        onError: err => alert('حدث خطأ أثناء معالجة الدفع عبر PayPal.')
    }).render('#paypal-button-container');
}
