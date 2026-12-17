document.addEventListener('DOMContentLoaded', () => {

// Global Search & Filter
function executeSearchAndFilter() {
  const searchInput = document.getElementById('filterSearch');
  const sizeSelect = document.getElementById('filterSize');
  const minPriceInput = document.getElementById('filterMinPrice');
  const maxPriceInput = document.getElementById('filterMaxPrice');

  const search = searchInput ? searchInput.value.trim() : '';
  const size = sizeSelect ? sizeSelect.value : '';
  const minPrice = minPriceInput ? minPriceInput.value : '';
  const maxPrice = maxPriceInput ? maxPriceInput.value : '';
  
  if (!search && !size && !minPrice && !maxPrice) {
    alert('Please enter a search term or select a filter.');
    return;
  }

  // Construct query string
  let qs = '?';
  if (search) qs += `search=${encodeURIComponent(search)}&`;
  if (size) qs += `size=${encodeURIComponent(size)}&`;
  if (minPrice) qs += `min_price=${minPrice}&`;
  if (maxPrice) qs += `max_price=${maxPrice}&`;

  const modal = document.getElementById('collectionModal');
  const grid = document.getElementById('modalProductsGrid');
  const nameEl = document.getElementById('modalCollectionName');
  const descEl = document.getElementById('modalCollectionDesc');

  nameEl.innerText = 'Search Results';
  descEl.innerText = 'Searching catalog...';
  grid.innerHTML = '<p style="color:white; text-align:center; width:100%;">Finding exquisite pieces...</p>';
  modal.classList.add('active');
  document.body.style.overflow = 'hidden';

  fetch(`/api/products${qs}`)
    .then(r => r.json())
    .then(products => {
      descEl.innerText = `Found ${products.length} product${products.length === 1 ? '' : 's'} matching your criteria.`;
      grid.innerHTML = '';
      if (!products || products.length === 0) {
         grid.innerHTML = '<p style="color:white;text-align:center;width:100%;padding:40px 0;">No products found matching your search.</p>';
         return;
      }
      products.forEach((prod) => {
        const card = document.createElement('div');
        card.className = 'product-card';
        card.style.cursor = 'pointer';
        const numericPrice = parseInt(String(prod.price).replace(/[^0-9]/g, '')) || prod.price;
        card.innerHTML = `
          <div class="product-img-wrapper">
            <img src="${prod.image_url || '/images/col_daily.png'}" alt="${prod.name}">
          </div>
          <div class="product-info">
            <h4 class="product-name">${prod.name}</h4>
            <p class="product-desc">${prod.description || ''}</p>
            <div class="product-price">₹${numericPrice}</div>
          </div>
        `;
        card.addEventListener('click', () => {
          if (typeof window.openProductDetails === 'function') {
            window.openProductDetails(prod);
          }
        });
        grid.appendChild(card);
      });
    })
    .catch(err => {
      console.error(err);
      grid.innerHTML = '<p style="color:#ff5252;text-align:center;width:100%;">Failed to load search results. Please try again.</p>';
    });
}

document.getElementById('applyFiltersBtn')?.addEventListener('click', executeSearchAndFilter);
document.getElementById('filterSearch')?.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    executeSearchAndFilter();
  }
});

  let currentUser = JSON.parse(localStorage.getItem('az_user') || 'null');
  let selectedProduct = null;
  let selectedSize = null;
  let selectedColor = null;
  let selectedQuantity = 1;

  function getUserAuthHeaders() {
    const token = localStorage.getItem('az_token');
    return token ? { 
      'Authorization': `Bearer ${token}`,
      'x-authorization': `Bearer ${token}`,
      'x-user-token': token
    } : {};
  }

  function handleSessionTerminated() {
    localStorage.removeItem('az_user');
    localStorage.removeItem('az_token');
    currentUser = null;
    alert("⚠️ Security Alert: Your account was logged into from another device. You have been logged out on this device.");
    window.location.reload();
  }

  function verifyActiveSession() {
    if (!currentUser || !currentUser.id || !localStorage.getItem('az_token')) return;
    fetch('/api/auth/verify-session', {
      headers: getUserAuthHeaders()
    }).then(async r => {
      if (r.status === 401) {
        const body = await r.json().catch(() => ({}));
        if (body.error === 'SESSION_TERMINATED') {
          handleSessionTerminated();
        }
      }
    }).catch(() => {});
  }

  function updateNavUser() {
    const navUser = document.getElementById('navAccountUser');
    if (navUser) {
      if (currentUser && currentUser.name) {
        const firstName = currentUser.name.split(' ')[0];
        navUser.innerText = firstName;
      } else {
        navUser.innerText = 'Account';
      }
    }
  }

  function updateMyRequestsBadge() {
    const badge = document.getElementById('myRequestsBadge');
    if (!currentUser || !currentUser.id) {
      if (badge) badge.style.display = 'none';
      return;
    }
    fetch(`/api/requests?user_id=${currentUser.id}`, {
      headers: getUserAuthHeaders()
    })
      .then(r => {
        if (r.status === 401) {
          handleSessionTerminated();
          return null;
        }
        return r.json();
      })
      .then(allReqs => {
        if (!allReqs || !Array.isArray(allReqs)) return;
        const activeReqs = allReqs.filter(r => r.status !== 'paid');
        if (badge) {
          if (activeReqs.length > 0) {
            badge.innerText = activeReqs.length;
            badge.style.display = 'inline-block';
          } else {
            badge.style.display = 'none';
          }
        }

        // Check for approved ('available') requests and notify the client
        const availableReqs = allReqs.filter(r => r.status === 'available');
        availableReqs.forEach(req => {
          const notifKey = `az_notif_seen_${req.id}`;
          if (!sessionStorage.getItem(notifKey)) {
            sessionStorage.setItem(notifKey, 'true');
            showInAppNotification(req);
          }
        });
      })
      .catch(() => {});
  }

  function showInAppNotification(req) {
    const toast = document.getElementById('clientNotifyToast');
    const title = document.getElementById('clientNotifyTitle');
    const body = document.getElementById('clientNotifyBody');
    const actBtn = document.getElementById('clientNotifyActionBtn');

    if (toast && title && body && actBtn) {
      title.innerText = '✨ Exclusive Request Approved!';
      body.innerHTML = `Great news! Your request for "${req.product_name}" is approved & ready for checkout.<br><strong style="color:#ff4d4d; font-size:0.9em;">⚠️ Valid for 24 hours only</strong>`;
      actBtn.onclick = () => {
        toast.style.display = 'none';
        window.openRequestsModal();
      };
      toast.style.display = 'block';

      setTimeout(() => {
        if (toast && toast.style.display !== 'none') {
          toast.style.opacity = '0';
          setTimeout(() => {
            toast.style.display = 'none';
            toast.style.opacity = '1';
          }, 400);
        }
      }, 14000);
    }

    // Native Web Notifications API if supported and granted
    if ("Notification" in window && Notification.permission === "granted") {
      try {
        let notifImg = req.image_url || '/images/col_daily.png';
        new Notification("AZ Fashion - Request Approved!", {
          body: `Your request for "${req.product_name}" has been approved! ⚠️ Valid for 24 hours only. Tap to checkout.`,
          icon: notifImg
        });
      } catch(e) {}
    }
  }

  // Intelligent Poller: Verifies active single-device session and updates notifications & badge
  // Automatically pauses when tab is backgrounded to eliminate unnecessary network traffic and save battery
  function runClientPoller() {
    if (currentUser && currentUser.id && !document.hidden) {
      verifyActiveSession();
      updateMyRequestsBadge();
    }
  }

  setInterval(runClientPoller, 25000);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && currentUser && currentUser.id) {
      runClientPoller(); // Instant sync upon refocusing tab
    }
  });

  // Request Web Notification permission as soon as opening the website
  function initNotificationPermission() {
    if ("Notification" in window) {
      if (Notification.permission === "default") {
        // 1. Prompt immediately upon opening the website
        try {
          Notification.requestPermission().catch(() => {});
        } catch(e) {}

        // 2. Also ensure prompt fires on very first user gesture (touch or click)
        // for mobile browsers that block passive permission requests
        const askOnFirstGesture = () => {
          if (Notification.permission === "default") {
            try {
              Notification.requestPermission().catch(() => {});
            } catch(e) {}
          }
          window.removeEventListener('click', askOnFirstGesture);
          window.removeEventListener('touchstart', askOnFirstGesture);
        };
        window.addEventListener('click', askOnFirstGesture, { once: true });
        window.addEventListener('touchstart', askOnFirstGesture, { once: true });
      }
    }
  }

  initNotificationPermission();

  updateNavUser();
  verifyActiveSession();
  updateMyRequestsBadge();

  // Initial Onboarding Check
  const onboardingFlow = document.getElementById('onboardingFlow');
  const mainSite = document.getElementById('mainSite');
  
  const tcAccepted = localStorage.getItem('az_tc_accepted') === 'true' || (currentUser && currentUser.tcAccepted);

  if (currentUser) {
    if (!tcAccepted) {
      onboardingFlow.classList.add('active');
      onboardingFlow.classList.add('tc-mode');
      document.getElementById('obStepAuth').classList.remove('active');
      document.getElementById('obStepTC').classList.add('active');
    } else {
      onboardingFlow.classList.remove('active');
      onboardingFlow.classList.remove('tc-mode');
      onboardingFlow.style.display = 'none';
      mainSite.style.display = 'block';
      document.body.style.overflow = 'auto';
    }
  } else {
    // Show onboarding
    onboardingFlow.classList.add('active');
  }
  // --- Preloader Animation ---
  const loader = document.getElementById('loader');
  const progress = document.querySelector('.progress');
  const title = document.querySelector('.loader-title');
  const bgs = document.querySelectorAll('.loader-bg');
  
  let w = 0;
  const int = setInterval(() => {
    w += Math.random() * 15;
    if (w >= 100) {
      w = 100;
      clearInterval(int);
      progress.style.width = '100%';
      
      // Animate out
      setTimeout(() => {
        title.style.opacity = '0';
        document.querySelector('.progress-bar').style.opacity = '0';
        
        bgs.forEach((bg, i) => {
          setTimeout(() => {
            bg.style.transform = 'scaleY(0)';
            bg.style.transition = 'transform 0.8s cubic-bezier(0.7, 0, 0.3, 1)';
          }, i * 200);
        });
        
        setTimeout(() => {
          loader.style.display = 'none';
          document.body.classList.remove('loading');
          
          // Trigger hero animations
          document.querySelectorAll('.hero-title .word').forEach((w, i) => {
            setTimeout(() => {
              w.style.transition = 'transform 1s cubic-bezier(0.16, 1, 0.3, 1), opacity 1s';
              w.style.transform = 'translateY(0)';
              w.style.opacity = '1';
            }, i * 200 + 500);
          });
        }, 1200);
      }, 500);
    } else {
      progress.style.width = w + '%';
    }
  }, 100);

  // --- Hero Slideshow ---
  const slides = document.querySelectorAll('.hero-slide');
  if (slides.length > 0) {
    let currentSlide = 0;
    setInterval(() => {
      slides[currentSlide].classList.remove('active');
      currentSlide = (currentSlide + 1) % slides.length;
      slides[currentSlide].classList.add('active');
    }, 6000); // Change slide every 4 seconds
  }



  // --- Parallax & Reveal on Scroll ---
  const parallaxEls = document.querySelectorAll('.parallax-el, .parallax-bg');
  const parallaxImgs = document.querySelectorAll('.parallax-img img');
  const reveals = document.querySelectorAll('.reveal');

  window.addEventListener('scroll', () => {
    const scrollY = window.scrollY;

    // Element Parallax
    parallaxEls.forEach(el => {
      const speed = el.getAttribute('data-speed') || 0.2;
      el.style.transform = `translateY(${scrollY * speed}px)`;
    });

    // Image Parallax (Inner scroll)
    parallaxImgs.forEach(img => {
      const parent = img.parentElement.parentElement;
      const rect = parent.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        const offset = (rect.top / window.innerHeight) * 20; // 20% movement
        img.style.transform = `translateY(${offset}%)`;
      }
    });

    // Reveal Elements
    reveals.forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight - 100) {
        el.classList.add('active');
      }
    });
  });

  // --- Scrollspy Navigation ---
  const observerOptions = { root: null, rootMargin: '-20% 0px -70% 0px', threshold: 0 };
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const radio = document.querySelector(`input[name="glass-nav"][value="${entry.target.id}"]`);
        if (radio) radio.checked = true;
      }
    });
  }, observerOptions);

  document.querySelectorAll('.scrollspy-section').forEach(sec => observer.observe(sec));

  // Premium header scroll effect
  const headerEl = document.querySelector('.header');
  if (headerEl) {
    window.addEventListener('scroll', () => {
      if (window.scrollY > 100) {
        headerEl.style.background = 'rgba(7, 7, 7, 0.85)';
        headerEl.style.padding = '15px 5%';
      } else {
        headerEl.style.background = 'rgba(7, 7, 7, 0.4)';
        headerEl.style.padding = '30px 5%';
      }
    }, { passive: true });
  }
  // header-scrolled flag


  // --- Fetch Collections & Horizontal Scroll ---
  const collectionsGrid = document.getElementById('collectionsGrid');
  const collectionsContainer = document.querySelector('.collections-container');

  if (collectionsGrid) {
    fetch('/api/collections?t=' + Date.now())
      .then(r => r.json())
      .then(data => {
        if (!data || data.length === 0) return;
        
        const loopedData = [...data, ...data];
        loopedData.forEach(item => {
          // Always use local bundled images for known categories
          const imageMap = {
            'Daily Wear': '/images/col_daily.png',
            'Party Wear': '/images/col_party.png',
            'Lucknow Chikankari': '/images/col_chikankari.png',
            'Pakistani Suits': '/images/col_pakistani.png',
            'Unstitched Suits': '/images/col_suits.png',
          };
          const imgUrl = imageMap[item.name] || item.image_url || '/images/col_daily.png';

          const card = document.createElement('div');
          card.className = 'collection-card-3d magnetic';
          card.innerHTML = `
            <img src="${imgUrl}" alt="${item.name}" onerror="this.onerror=null;this.src='/images/col_daily.png'">
            <div class="card-3d-overlay">
              <h3>${item.name}</h3>
              <p>${item.description}</p>
            </div>
          `;
          card.addEventListener('click', () => {
            openCollectionModal(item);
          });
          collectionsGrid.appendChild(card);
        });

        // 3D Tilt Effect on dynamically added cards
        const cards = document.querySelectorAll('.collection-card-3d');
        cards.forEach(card => {
          card.addEventListener('mousemove', (e) => {
            const r = card.getBoundingClientRect();
            const x = e.clientX - r.left - r.width/2;
            const y = e.clientY - r.top - r.height/2;
            card.style.transform = `rotateX(${-y/10}deg) rotateY(${x/10}deg)`;
          });
          card.addEventListener('mouseleave', () => {
            card.style.transform = `rotateX(0) rotateY(0)`;
          });
        });
        // Manual touch swipe & mouse drag + auto-sliding
        if (collectionsContainer) {
          let isDown = false;
          let startX, scrollLeftVal;
          let autoScrollActive = true;
          let resumeTimeout = null;

          collectionsContainer.addEventListener('mousedown', (e) => {
            isDown = true;
            autoScrollActive = false;
            startX = e.pageX - collectionsContainer.offsetLeft;
            scrollLeftVal = collectionsContainer.scrollLeft;
          });
          window.addEventListener('mouseup', () => {
            if (isDown) {
              isDown = false;
              clearTimeout(resumeTimeout);
              resumeTimeout = setTimeout(() => { autoScrollActive = true; }, 2000);
            }
          });
          collectionsContainer.addEventListener('mousemove', (e) => {
            if (!isDown) return;
            e.preventDefault();
            const x = e.pageX - collectionsContainer.offsetLeft;
            const walk = (x - startX) * 1.5;
            collectionsContainer.scrollLeft = scrollLeftVal - walk;
          });

          collectionsContainer.addEventListener('touchstart', () => {
            autoScrollActive = false;
            clearTimeout(resumeTimeout);
          }, { passive: true });
          collectionsContainer.addEventListener('touchend', () => {
            clearTimeout(resumeTimeout);
            resumeTimeout = setTimeout(() => { autoScrollActive = true; }, 2500);
          }, { passive: true });

          setInterval(() => {
            if (autoScrollActive && !isDown) {
              collectionsContainer.scrollLeft += 1;
              if (collectionsContainer.scrollLeft >= (collectionsGrid.scrollWidth / 2)) {
                collectionsContainer.scrollLeft = 0;
              }
            }
          }, 30);
        }
      })
      .catch(console.error);
  }

  // Navigation Logic
  document.querySelectorAll('input[name="glass-nav"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      const targetId = e.target.value;
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  // --- Collection Modal Logic ---
  const modal = document.getElementById('collectionModal');
  const modalClose = document.querySelector('.modal-close');
  const modalBackdrop = document.querySelector('.modal-backdrop');
  
  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modalBackdrop) modalBackdrop.addEventListener('click', closeModal);

  function closeModal() {
    modal.classList.remove('active');
    document.body.style.overflow = 'auto'; // restore scroll
  }

  window.openCollectionModal = function(collection) {
    document.getElementById('modalCollectionName').innerText = collection.name;
    document.getElementById('modalCollectionDesc').innerText = collection.description;
    
    const grid = document.getElementById('modalProductsGrid');
    grid.innerHTML = '<p style="color:white; text-align:center;">Loading exquisite pieces...</p>';
    
    modal.classList.add('active');
    document.body.style.overflow = 'hidden'; // prevent background scrolling

    fetch(`/api/products?collection_id=${collection.id}`)
      .then(r => r.json())
      .then(products => {
        grid.innerHTML = '';
        if (products.length === 0) {
          grid.innerHTML = '<p style="color:white;">No products found in this collection currently.</p>';
          return;
        }
        products.forEach(prod => {
          const pCard = document.createElement('div');
          pCard.className = 'product-card';
          pCard.style.cursor = 'pointer';
          const numericPrice = parseInt(String(prod.price).replace(/[^0-9]/g, ''));
          pCard.innerHTML = `
            <div class="product-img-wrapper">
              <img src="${prod.image_url}" alt="${prod.name}">
            </div>
            <div class="product-info">
              <h4 class="product-name">${prod.name}</h4>
              <p class="product-desc">${prod.description}</p>
              <div class="product-price">₹${numericPrice}</div>
            </div>
          `;
          pCard.addEventListener('click', () => window.openProductDetails(prod));
          grid.appendChild(pCard);
        });
      })
      .catch(e => {
        grid.innerHTML = '<p style="color:red;">Error loading products.</p>';
      });
  };

  // --- E-COMMERCE LOGIC ---
  
  // 1. Full-Screen Onboarding Flow
  const obAuthForm = document.getElementById('obAuthForm');
  const obForgotForm = document.getElementById('obForgotForm');
  const obAddressForm = document.getElementById('obAddressForm');
  
  const stepAuth = document.getElementById('obStepAuth');
  const stepAddress = document.getElementById('obStepAddress');
  
  const authToggle = document.getElementById('obAuthToggle');
  const authToggleText = document.getElementById('obAuthToggleText');
  const authSubmitText = document.getElementById('obAuthSubmitText');
  const authTitle = document.getElementById('obAuthTitle');
  const nameGroup = document.getElementById('obNameGroup');
  const nameInput = document.getElementById('obNameInput');
  const forgotToggle = document.getElementById('obForgotPasswordToggle');
  const forgotBack = document.getElementById('obForgotBack');

  const obTabSignup = document.getElementById('obTabSignup');
  const obTabLogin = document.getElementById('obTabLogin');
  const obPhoneGroup = document.getElementById('obPhoneGroup');
  const obPhoneInput = document.getElementById('obPhoneInput');
  const obEmailLabel = document.getElementById('obEmailLabel');
  const obRememberRow = document.getElementById('obRememberRow');

  let isLoginMode = false; // Default to Create Account for new visitors

  function setAuthMode(loginMode) {
    isLoginMode = loginMode;
    if (isLoginMode) {
      if (obTabLogin) {
        obTabLogin.style.background = 'var(--gold)';
        obTabLogin.style.color = '#000';
        obTabLogin.style.borderColor = 'var(--gold)';
        obTabLogin.style.fontWeight = 'bold';
      }
      if (obTabSignup) {
        obTabSignup.style.background = 'transparent';
        obTabSignup.style.color = '#fff';
        obTabSignup.style.borderColor = 'rgba(255,255,255,0.2)';
        obTabSignup.style.fontWeight = '500';
      }
      authTitle.innerText = 'Sign in to access your unique requests and account.';
      authSubmitText.innerText = 'Sign In';
      authToggleText.innerText = "Don't have an account?";
      authToggle.innerText = 'Create Account';
      if (nameGroup) nameGroup.style.display = 'none';
      if (nameInput) nameInput.required = false;
      if (obPhoneGroup) obPhoneGroup.style.display = 'none';
      if (obPhoneInput) obPhoneInput.required = false;
      if (obEmailLabel) obEmailLabel.innerText = 'Email or Mobile Number';
      if (document.getElementById('obEmailInput')) document.getElementById('obEmailInput').placeholder = 'Enter email or 10-digit mobile';
      if (obRememberRow) obRememberRow.style.display = 'flex';
    } else {
      if (obTabSignup) {
        obTabSignup.style.background = 'var(--gold)';
        obTabSignup.style.color = '#000';
        obTabSignup.style.borderColor = 'var(--gold)';
        obTabSignup.style.fontWeight = 'bold';
      }
      if (obTabLogin) {
        obTabLogin.style.background = 'transparent';
        obTabLogin.style.color = '#fff';
        obTabLogin.style.borderColor = 'rgba(255,255,255,0.2)';
        obTabLogin.style.fontWeight = '500';
      }
      authTitle.innerText = 'Create your exclusive client account to enter the boutique.';
      authSubmitText.innerText = 'Create Account & Enter';
      authToggleText.innerText = 'Already have an account?';
      authToggle.innerText = 'Sign in';
      if (nameGroup) {
        nameGroup.style.display = 'flex';
        nameGroup.style.flexDirection = 'column';
      }
      if (nameInput) nameInput.required = true;
      if (obPhoneGroup) {
        obPhoneGroup.style.display = 'flex';
        obPhoneGroup.style.flexDirection = 'column';
      }
      if (obPhoneInput) obPhoneInput.required = true;
      if (obEmailLabel) obEmailLabel.innerText = 'Email Address';
      if (document.getElementById('obEmailInput')) document.getElementById('obEmailInput').placeholder = 'Enter your email';
      if (obRememberRow) obRememberRow.style.display = 'none';
    }
  }

  obTabSignup?.addEventListener('click', () => setAuthMode(false));
  obTabLogin?.addEventListener('click', () => setAuthMode(true));
  authToggle?.addEventListener('click', () => setAuthMode(!isLoginMode));

  setAuthMode(false); // Initial state is sign up

  forgotToggle?.addEventListener('click', () => {
    obAuthForm.style.display = 'none';
    obForgotForm.style.display = 'flex';
    authTitle.innerText = 'Reset your password to regain access.';
  });

  forgotBack?.addEventListener('click', () => {
    obForgotForm.style.display = 'none';
    obAuthForm.style.display = 'flex';
    authTitle.innerText = isLoginMode ? 'Sign in to access your unique requests and account.' : 'Create your exclusive client account to enter the boutique.';
  });

  obForgotForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('obForgotEmail').value;
    const newPassword = document.getElementById('obForgotNewPassword').value;
    
    // Validate min 8 char, 1 capital, 1 special, no space, 1 digit
    const passRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_\-+={}[\]|\\:;"'<>,.?/])(?!.*\s).{8,}$/;
    if (!passRegex.test(newPassword)) {
      return alert("Password must be at least 8 characters, with 1 capital letter, 1 number, 1 special character, and NO spaces.");
    }
    
    fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, newPassword })
    }).then(r => r.json()).then(res => {
      if (res.error) return alert(res.error);
      alert("Password reset successfully! Please log in.");
      document.getElementById('obForgotNewPassword').value = '';
      forgotBack.click();
    }).catch(err => {
      console.error(err);
      alert("Failed to connect to the server.");
    });
  });

  obAuthForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = nameInput ? nameInput.value.trim() : '';
    const emailOrIdentifier = document.getElementById('obEmailInput').value.trim();
    const phone = obPhoneInput ? obPhoneInput.value.trim() : '';
    const password = document.getElementById('obPasswordInput').value;
    
    const endpoint = isLoginMode ? '/api/auth/login' : '/api/auth/register';
    const body = isLoginMode 
      ? { identifier: emailOrIdentifier, password } 
      : { name, email: emailOrIdentifier, phone, password };
    
    const origSubmitText = authSubmitText.innerText;
    authSubmitText.innerText = 'Authenticating...';

    fetch(`${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(r => r.json()).then(res => {
      authSubmitText.innerText = origSubmitText;
      if (res.error) return alert(res.error);
      
      // Successful Login OR Sign Up
      currentUser = res.user;
      localStorage.setItem('az_user', JSON.stringify(currentUser));
      if (res.token) localStorage.setItem('az_token', res.token);
      
      updateNavUser();
      updateMyRequestsBadge();

      stepAuth.classList.remove('active');
      unlockMainSite();
    }).catch(err => {
      authSubmitText.innerText = origSubmitText;
      console.error(err);
      alert("Failed to connect to server. Please check your connection.");
    });
  });



  // --- Account Dashboard Logic ---
  window.openAccountModal = () => {
    if (!currentUser) return alert("Please log in first.");
    
    document.getElementById('accName').innerText = currentUser.name || 'Valued Client';
    document.getElementById('accEmail').innerText = currentUser.email || '';
    const phoneDisplay = document.getElementById('accPhoneDisplay');
    if (phoneDisplay) {
      phoneDisplay.innerHTML = currentUser.phone ? '<i class="fas fa-phone"></i> ' + currentUser.phone : '';
    }
    const clientDisplay = document.getElementById('accClientId');
    if (clientDisplay) {
      clientDisplay.innerText = 'Account ID: #AZ-' + currentUser.id;
    }
    
    renderAccountAddresses();
    
    // Fetch Orders (paid requests)
    const ordersList = document.getElementById('accOrdersList');
    ordersList.innerHTML = '<p>Loading your orders...</p>';
    
    fetch(`/api/requests?user_id=${currentUser.id}`, {
      headers: getUserAuthHeaders()
    })
      .then(r => {
        if (r.status === 401) {
          handleSessionTerminated();
          return null;
        }
        return r.json();
      })
      .then(reqs => {
        if (!reqs) return;
        ordersList.innerHTML = '';
        const validReqs = reqs.filter(r => ['paid', 'shipped', 'delivered'].includes(r.status));
        if (validReqs.length === 0) {
          ordersList.innerHTML = '<p style="font-size: 0.9rem; opacity: 0.8;">No orders found. Explore our collections to place an order!</p>';
        } else {
          validReqs.forEach(r => {
            const orderDate = new Date(r.created_at);
            const deliveryDate = new Date(orderDate);
            deliveryDate.setDate(deliveryDate.getDate() + 10);
            const deliveryStr = deliveryDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

            const trackMatch = (r.color || '').match(/\| Courier: (.*?) \| Track: (.*)/);
            const courier = trackMatch ? trackMatch[1] : null;
            const trackId = trackMatch ? trackMatch[2] : null;
            
            const displayColor = (r.color || '').split(' | Courier: ')[0];

            let statusStep = 1;
            if (r.status === 'shipped') statusStep = 2;
            if (r.status === 'delivered') statusStep = 3;

            const trackingHtml = statusStep >= 2 && trackId ? `
              <div style="margin-top: 15px; background: rgba(0,0,0,0.2); padding: 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.05);">
                <div style="font-size: 0.85rem; color: var(--gold); margin-bottom: 5px;">🚚 ${courier}</div>
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                  <div style="font-family: monospace; font-size: 1rem; color: white;">ID: ${trackId}</div>
                  <div style="display: flex; gap: 10px;">
                    <button onclick="navigator.clipboard.writeText('${trackId}'); alert('Tracking ID copied!');" style="background: transparent; border: 1px solid rgba(255,255,255,0.3); color: white; padding: 4px 10px; border-radius: 4px; font-size: 0.8rem; cursor: pointer; transition: 0.3s;">Copy ID</button>
                    <a href="https://17track.net/en/track?nums=${trackId}" target="_blank" style="background: var(--gold); color: black; text-decoration: none; padding: 4px 10px; border-radius: 4px; font-size: 0.8rem; font-weight: bold; transition: 0.3s;">Track Package</a>
                  </div>
                </div>
              </div>
            ` : '';

            ordersList.innerHTML += `
              <div style="background: rgba(255,255,255,0.05); padding: 20px; border-radius: 12px; margin-bottom: 15px; border: 1px solid rgba(255,255,255,0.05);">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 10px; margin-bottom: 15px;">
                  <div>
                    <h4 style="color: white; margin-bottom: 5px; font-size: 1.1rem;">${r.product_name}</h4>
                    <p style="font-size: 0.85rem; color: rgba(255,255,255,0.7); margin: 0;">Size/Qty: ${r.size} | Color: ${displayColor}</p>
                    <p style="font-size: 0.85rem; color: rgba(255,255,255,0.5); margin: 2px 0 0 0;">Ordered: ${orderDate.toLocaleDateString()}</p>
                  </div>
                  <div style="text-align: right;">
                    <div style="color: var(--gold); font-size: 0.85rem; font-weight: bold; margin-bottom: 2px;">Estimated Delivery</div>
                    <div style="color: white; font-size: 0.95rem;">By ${deliveryStr} (10 Days)</div>
                  </div>
                </div>

                <div style="display: flex; justify-content: space-between; position: relative; margin-top: 25px; margin-bottom: ${trackingHtml ? '5px' : '20px'};">
                  <div style="position: absolute; top: 12px; left: 10%; right: 10%; height: 2px; background: rgba(255,255,255,0.1); z-index: 0;">
                    <div style="height: 100%; background: #4caf50; width: ${statusStep === 1 ? '0%' : statusStep === 2 ? '50%' : '100%'}; transition: width 0.5s;"></div>
                  </div>
                  
                  <div style="position: relative; z-index: 1; text-align: center; width: 33%;">
                    <div style="width: 26px; height: 26px; border-radius: 50%; background: ${statusStep >= 1 ? '#4caf50' : '#333'}; color: white; display: flex; align-items: center; justify-content: center; margin: 0 auto 8px auto; font-size: 0.8rem;"><i class="fas fa-check"></i></div>
                    <div style="font-size: 0.75rem; color: ${statusStep >= 1 ? 'white' : 'rgba(255,255,255,0.5)'}; font-weight: bold;">Confirmed</div>
                  </div>
                  <div style="position: relative; z-index: 1; text-align: center; width: 33%;">
                    <div style="width: 26px; height: 26px; border-radius: 50%; background: ${statusStep >= 2 ? '#4caf50' : '#333'}; color: white; display: flex; align-items: center; justify-content: center; margin: 0 auto 8px auto; font-size: 0.8rem;"><i class="fas ${statusStep >= 2 ? 'fa-check' : 'fa-truck'}"></i></div>
                    <div style="font-size: 0.75rem; color: ${statusStep >= 2 ? 'white' : 'rgba(255,255,255,0.5)'}; font-weight: bold;">Dispatched</div>
                  </div>
                  <div style="position: relative; z-index: 1; text-align: center; width: 33%;">
                    <div style="width: 26px; height: 26px; border-radius: 50%; background: ${statusStep >= 3 ? '#4caf50' : '#333'}; color: white; display: flex; align-items: center; justify-content: center; margin: 0 auto 8px auto; font-size: 0.8rem;"><i class="fas ${statusStep >= 3 ? 'fa-check' : 'fa-home'}"></i></div>
                    <div style="font-size: 0.75rem; color: ${statusStep >= 3 ? 'white' : 'rgba(255,255,255,0.5)'}; font-weight: bold;">Delivered</div>
                  </div>
                </div>

                ${trackingHtml}

                <div style="margin-top: 15px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 15px; text-align: right;">
                  <a href="https://wa.me/+918210634488?text=Hi,%20I%20have%20an%20issue%20with%20my%20order%20for%20${encodeURIComponent(r.product_name)}." target="_blank" style="font-size: 0.85rem; color: rgba(255,255,255,0.6); text-decoration: underline;">Need Help / Report Damage?</a>
                </div>
              </div>
            `;
          });
        }
      });
      
    document.getElementById('accountModal').classList.add('active');
  };

  function renderAccountAddresses() {
    const list = document.getElementById('accAddressesList');
    list.innerHTML = '';
    
    let addresses = [];
    if (currentUser.address) {
      try {
        addresses = JSON.parse(currentUser.address);
        if (!Array.isArray(addresses)) addresses = [currentUser.address];
      } catch(e) {
        addresses = [currentUser.address];
      }
    }
    
    if (addresses.length === 0) {
      list.innerHTML = '<p style="font-size: 0.9rem; opacity: 0.8;">No saved addresses.</p>';
    } else {
      addresses.forEach(addr => {
        list.innerHTML += `
          <div style="background: rgba(255,255,255,0.05); padding: 10px; border-radius: 5px; font-size: 0.9rem;">
            ${addr}
          </div>
        `;
      });
    }
  }

  const accAddAddressForm = document.getElementById('accAddAddressForm');
  if (accAddAddressForm) {
    accAddAddressForm.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const house = document.getElementById('accHouseNo').value.trim();
      const street = document.getElementById('accStreet').value.trim();
      const landmark = document.getElementById('accLandmark').value.trim();
      const city = document.getElementById('accCity').value.trim();
      const pin = document.getElementById('accPincode').value.trim();
      const phone = document.getElementById('accPhone') ? document.getElementById('accPhone').value.trim() : '';
      
      if (!house || !street || !city || !pin || !phone) {
        return alert("Please fill all required address fields, including your mobile/phone number.");
      }
      
      const newAddr = `${house} ${street}, ${landmark ? 'Near '+landmark+', ' : ''}${city} - ${pin} (Ph: ${phone})`;
      
      let addresses = [];
      if (currentUser.address) {
        try { addresses = JSON.parse(currentUser.address); } catch(e) {}
        if (!Array.isArray(addresses)) addresses = [currentUser.address];
      }
      
      addresses.push(newAddr);
      const addressArrStr = JSON.stringify(addresses);
      
      fetch('/api/user/address', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getUserAuthHeaders() },
        body: JSON.stringify({ user_id: currentUser.id, name: currentUser.name, address: addressArrStr })
      }).then(r => {
        if (r.status === 401) {
          handleSessionTerminated();
          return;
        }
        currentUser.address = addressArrStr;
        localStorage.setItem('az_user', JSON.stringify(currentUser));
        
        if (document.getElementById('accPhone')) document.getElementById('accPhone').value = '';
        document.getElementById('accHouseNo').value = '';
        document.getElementById('accStreet').value = '';
        document.getElementById('accLandmark').value = '';
        document.getElementById('accCity').value = '';
        document.getElementById('accPincode').value = '';
        
        document.getElementById('accAddAddressForm').style.display = 'none';
        
        renderAccountAddresses();
      });
    });
  }

  window.logoutUser = () => {
    localStorage.removeItem('az_user');
    localStorage.removeItem('az_token');
    window.location.reload();
  };

  window.deleteAccount = () => {
    if (confirm("Are you sure you want to permanently delete your account? This action cannot be undone.")) {
      fetch('/api/user/' + currentUser.id, {
        method: 'DELETE',
        headers: getUserAuthHeaders()
      }).then(res => {
        if (res.status === 401) {
          handleSessionTerminated();
          return;
        }
        if (!res.ok) throw new Error('Failed to delete account');
        alert("Your account has been deleted.");
        localStorage.removeItem('az_user');
        localStorage.removeItem('az_token');
        window.location.reload();
      }).catch(err => {
        alert("An error occurred while deleting your account.");
      });
    }
  };

  function unlockMainSite() {
    const isTcAlreadyAccepted = localStorage.getItem('az_tc_accepted') === 'true' || (currentUser && currentUser.tcAccepted);
    if (isTcAlreadyAccepted) {
      const onboardingFlow = document.getElementById('onboardingFlow');
      if (onboardingFlow) {
        onboardingFlow.classList.remove('active');
        onboardingFlow.style.display = 'none';
      }
      const mainSite = document.getElementById('mainSite');
      if (mainSite) {
        mainSite.style.display = 'block';
        mainSite.style.opacity = '1';
      }
      document.body.style.overflow = 'auto';
      return;
    }

    document.getElementById('obStepAuth').classList.remove('active');
    setTimeout(() => {
      const obFlow = document.getElementById('onboardingFlow');
      if (obFlow) obFlow.classList.add('tc-mode');
      document.getElementById('obStepTC').classList.add('active');
    }, 300);
  }

  document.getElementById('obTcSubmitBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    const checkbox = document.getElementById('obTcCheckbox');
    if (checkbox && !checkbox.checked) {
      alert("Please check 'I have read and agree to these terms' to enter.");
      return;
    }
    
    localStorage.setItem('az_tc_accepted', 'true');
    if (currentUser) {
      currentUser.tcAccepted = true;
      localStorage.setItem('az_user', JSON.stringify(currentUser));
    }

    if ("Notification" in window && Notification.permission === "default") {
      try { Notification.requestPermission().catch(() => {}); } catch(err) {}
    }

    const onboardingFlow = document.getElementById('onboardingFlow');
    const mainSite = document.getElementById('mainSite');
    if (onboardingFlow) {
      onboardingFlow.style.opacity = '0';
      onboardingFlow.style.pointerEvents = 'none';
      setTimeout(() => {
        onboardingFlow.classList.remove('active');
        onboardingFlow.classList.remove('tc-mode');
        onboardingFlow.style.display = 'none';
        if (mainSite) {
          mainSite.style.display = 'block';
          mainSite.style.opacity = '1';
        }
        document.body.style.overflow = 'auto';
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 400);
    }
  });

  // 2. Product Details Flow
  const pdModal = document.getElementById('productDetailsModal');
  
  window.openProductDetails = (prod) => {
    selectedProduct = prod;
    selectedSize = null;
    selectedColor = null;

    // Check if Unstitched Suits (Category ID 8 or "Unstitched" in name or sizes)
    const isUnstitched = (prod.collection_id === 8) || 
      (prod.name && prod.name.toLowerCase().includes('unstitched')) || 
      (prod.sizes && prod.sizes.some(s => (typeof s === 'object' ? s.name : s).toLowerCase().includes('unstitched'))) || 
      (!prod.sizes || prod.sizes.length === 0);

    if (isUnstitched) {
      selectedSize = 'Unstitched';
      selectedColor = 'Unstitched';
    }
    
    document.getElementById('pdName').innerText = prod.name;
    document.getElementById('pdDesc').innerText = prod.description;
    document.getElementById('pdPrice').innerText = `₹${prod.price}`;

    // Multi-image gallery setup
    let images = prod.images || [];
    if (!images || images.length === 0) {
      images = [prod.image_url || '/images/col_daily.png'];
    }
    
    let currentImgIdx = 0;
    const pdImg = document.getElementById('pdImg');
    const pdPrevImgBtn = document.getElementById('pdPrevImgBtn');
    const pdNextImgBtn = document.getElementById('pdNextImgBtn');
    const pdImgCounter = document.getElementById('pdImgCounter');
    const pdThumbnailsList = document.getElementById('pdThumbnailsList');
    
    function showImage(idx) {
      currentImgIdx = (idx + images.length) % images.length;
      if (pdImg) {
        pdImg.style.opacity = '0.3';
        pdImg.src = images[currentImgIdx];
        setTimeout(() => { pdImg.style.opacity = '1'; }, 100);
      }
      
      if (images.length > 1) {
        if (pdPrevImgBtn) pdPrevImgBtn.style.display = 'flex';
        if (pdNextImgBtn) pdNextImgBtn.style.display = 'flex';
        if (pdImgCounter) {
          pdImgCounter.style.display = 'block';
          pdImgCounter.innerText = `${currentImgIdx + 1} / ${images.length}`;
        }
        
        // Highlight active thumbnail
        if (pdThumbnailsList) {
          Array.from(pdThumbnailsList.children).forEach((thumb, i) => {
            thumb.style.borderColor = (i === currentImgIdx) ? 'var(--gold)' : 'rgba(255,255,255,0.2)';
            thumb.style.opacity = (i === currentImgIdx) ? '1' : '0.5';
          });
        }
      } else {
        if (pdPrevImgBtn) pdPrevImgBtn.style.display = 'none';
        if (pdNextImgBtn) pdNextImgBtn.style.display = 'none';
        if (pdImgCounter) pdImgCounter.style.display = 'none';
      }
    }

    if (pdThumbnailsList) {
      pdThumbnailsList.innerHTML = '';
      if (images.length > 1) {
        images.forEach((img, i) => {
          const thumb = document.createElement('img');
          thumb.src = img;
          thumb.style.cssText = 'width: 55px; height: 70px; object-fit: cover; border-radius: 6px; cursor: pointer; border: 2px solid rgba(255,255,255,0.2); opacity: 0.5; transition: 0.2s; flex-shrink: 0;';
          thumb.onclick = () => showImage(i);
          pdThumbnailsList.appendChild(thumb);
        });
      }
    }

    if (pdPrevImgBtn) pdPrevImgBtn.onclick = (e) => { e.stopPropagation(); showImage(currentImgIdx - 1); };
    if (pdNextImgBtn) pdNextImgBtn.onclick = (e) => { e.stopPropagation(); showImage(currentImgIdx + 1); };
    
    // Mobile Touch Swiping on main image
    let touchStartX = 0;
    const mainImgWrap = document.querySelector('.product-main-img-wrap');
    if (mainImgWrap) {
      mainImgWrap.ontouchstart = (e) => { touchStartX = e.touches[0].clientX; };
      mainImgWrap.ontouchend = (e) => {
        const touchEndX = e.changedTouches[0].clientX;
        if (touchStartX - touchEndX > 40 && images.length > 1) {
          showImage(currentImgIdx + 1);
        } else if (touchEndX - touchStartX > 40 && images.length > 1) {
          showImage(currentImgIdx - 1);
        }
      };
    }

    showImage(0);
    
    // Render Colors
    const colorContainerWrap = document.getElementById('pdColorContainer');
    const colorsContainer = document.getElementById('pdColors');
    
    // Store original gallery to restore or filter from
    let allImages = prod.images || [];
    if (!allImages || allImages.length === 0) {
      allImages = [prod.image_url || '/images/col_daily.png'];
    }
    
    if (isUnstitched) {
      if (colorContainerWrap) colorContainerWrap.style.display = 'none';
      if (colorsContainer) colorsContainer.innerHTML = '';
      selectedColor = 'Unstitched';
    } else if (colorContainerWrap && colorsContainer) {
      let colorsArr = [];
      if (prod.colors) {
        try { colorsArr = typeof prod.colors === 'string' ? JSON.parse(prod.colors) : prod.colors; } catch(e) {}
      }
      
      // Filter out 'default' and 'unstitched'
      colorsArr = colorsArr.filter(c => {
        if (typeof c === 'string') return c && c.toLowerCase() !== 'default' && c.toLowerCase() !== 'unstitched';
        if (typeof c === 'object' && c.name) return c.name.toLowerCase() !== 'default' && c.name.toLowerCase() !== 'unstitched';
        return false;
      });
      
      colorsContainer.innerHTML = '';
      if (colorsArr.length > 0) {
        colorContainerWrap.style.display = 'block';
        colorsArr.forEach((cObj, idx) => {
          const isComplex = typeof cObj === 'object';
          const cName = isComplex ? cObj.name : cObj;
          
          const btn = document.createElement('button');
          btn.className = 'color-btn';
          btn.style.backgroundColor = 'transparent';
          btn.style.border = '1px solid rgba(255,255,255,0.4)';
          btn.title = cName;
          btn.innerText = cName;
          btn.style.width = 'auto';
          btn.style.minWidth = '50px';
          btn.style.padding = '5px 15px';
          btn.style.borderRadius = '20px';
          btn.style.color = 'white';
          btn.style.cursor = 'pointer';
          
          btn.onclick = () => {
            document.querySelectorAll('.color-btn').forEach(b => {
                b.classList.remove('selected');
                b.style.borderColor = 'rgba(255,255,255,0.4)';
                b.style.color = 'white';
            });
            btn.classList.add('selected');
            btn.style.borderColor = 'var(--gold)';
            btn.style.color = 'var(--gold)';
            selectedColor = cName;
            
            // Re-build gallery based on the color's images
            if (isComplex && cObj.count > 0 && cObj.index >= 0) {
              images = allImages.slice(cObj.index, cObj.index + cObj.count);
            } else {
              images = allImages;
            }
            
            // Re-render thumbnails for the active gallery
            if (pdThumbnailsList) {
              pdThumbnailsList.innerHTML = '';
              if (images.length > 1) {
                images.forEach((img, i) => {
                  const thumb = document.createElement('img');
                  thumb.src = img;
                  thumb.style.cssText = 'width: 55px; height: 70px; object-fit: cover; border-radius: 6px; cursor: pointer; border: 2px solid rgba(255,255,255,0.2); opacity: 0.5; transition: 0.2s; flex-shrink: 0;';
                  thumb.onclick = () => showImage(i);
                  pdThumbnailsList.appendChild(thumb);
                });
              }
            }
            
            // Jump to the image index for this color
            if (!isComplex && images.length > 0) {
              const targetImgIdx = Math.min(idx, images.length - 1);
              showImage(targetImgIdx);
            } else {
              showImage(0); // If complex, we sliced the gallery, so start at 0
            }
          };
          colorsContainer.appendChild(btn);
        });
      } else {
        colorContainerWrap.style.display = 'none';
      }
    }

    const sizeWrap = document.getElementById('pdSizeWrap');
    if (isUnstitched) {
      selectedSize = 'Unstitched';
      if (sizeWrap) {
        sizeWrap.innerHTML = `
          <h4 style="margin-bottom: 8px; color: var(--gold); display: flex; align-items: center; gap: 8px;"><i class="fas fa-cut"></i> Sizing Specification</h4>
          <div style="display: inline-flex; align-items: center; gap: 8px; padding: 8px 16px; background: rgba(212,175,55,0.12); border: 1px solid var(--gold); border-radius: 20px; font-size: 0.9rem; color: var(--gold); font-weight: 600;">
            <i class="fas fa-check-circle" style="color: #4caf50;"></i> Unstitched Fabric Set &bull; Free Size / Ready-to-Stitch
          </div>
        `;
      }
    } else {
      if (sizeWrap) {
        sizeWrap.innerHTML = `
          <h4 style="margin-bottom: 10px; color: var(--gold);">Select Size</h4>
          <div id="pdSizes" style="display: flex; gap: 10px; flex-wrap: wrap;"></div>
        `;
      }
      const sizesContainer = document.getElementById('pdSizes');
      if (sizesContainer) {
        sizesContainer.innerHTML = '';
        (prod.sizes || []).forEach(sizeObj => {
          const sizeName = typeof sizeObj === 'object' ? sizeObj.name : sizeObj;
          const sizeStock = typeof sizeObj === 'object' ? sizeObj.stock : 10;
          
          const btn = document.createElement('button');
          btn.className = 'size-btn';
          btn.innerText = sizeName;
          if (sizeStock <= 0) {
            btn.disabled = true;
            btn.style.opacity = '0.4';
            btn.style.cursor = 'not-allowed';
            btn.innerText += ' (Out of stock)';
          }
          btn.onclick = () => {
            document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            selectedSize = sizeName;
          };
          sizesContainer.appendChild(btn);
        });
      }
    }

    // Handle Quantity UI
    selectedQuantity = 1;
    const qtyInput = document.getElementById('qtyInput');
    const qtyMinus = document.getElementById('qtyMinus');
    const qtyPlus = document.getElementById('qtyPlus');
    if (qtyInput) qtyInput.value = 1;
    
    if (qtyMinus && qtyPlus) {
      qtyMinus.onclick = () => {
        if (selectedQuantity > 1) {
          selectedQuantity--;
          qtyInput.value = selectedQuantity;
        }
      };
      qtyPlus.onclick = () => {
        // Find stock of selected size to enforce max quantity
        let maxStock = 10;
        if (isUnstitched) {
          const sObj = (prod.sizes || [])[0];
          if (sObj && typeof sObj === 'object') maxStock = sObj.stock || 20;
          else maxStock = 20;
        } else if (selectedSize) {
          const sObj = (prod.sizes || []).find(s => (typeof s === 'object' ? s.name : s) === selectedSize);
          if (sObj && typeof sObj === 'object') maxStock = sObj.stock;
        }
        if (selectedQuantity < maxStock) {
          selectedQuantity++;
          qtyInput.value = selectedQuantity;
        } else {
          alert('Maximum available stock is ' + maxStock);
        }
      };
    }

    // Render Reviews
    function renderReviews(reviews) {
      const reviewsContainer = document.getElementById('pdReviewsList');
      reviewsContainer.innerHTML = '';
      (reviews || []).forEach(r => {
        reviewsContainer.innerHTML += `
          <div style="background: rgba(255,255,255,0.05); padding: 15px; border-radius: 8px;">
            <div style="font-weight: bold; color: var(--gold);">${r.user} - ${r.rating}★</div>
            <div style="font-size: 0.9rem; margin-top: 5px; opacity: 0.8;">${r.comment}</div>
          </div>
        `;
      });
    }
    
    renderReviews(prod.reviews);
    document.getElementById('addReviewForm').style.display = 'none';

    // Populate Suggestions
    const suggestionsDiv = document.getElementById('pdSuggestions');
    const suggestionsList = document.getElementById('pdSuggestionsList');
    if (suggestionsDiv && suggestionsList) {
      suggestionsList.innerHTML = '<p style="color:var(--gold);">Loading suggestions...</p>';
      suggestionsDiv.style.display = 'block';
      
      fetch(`/api/products?collection_id=${prod.collection_id}`)
        .then(r => r.json())
        .then(similar => {
          suggestionsList.innerHTML = '';
          const filtered = similar.filter(p => p.id !== prod.id).slice(0, 5); // show up to 5
          if (filtered.length === 0) {
            suggestionsDiv.style.display = 'none';
          } else {
            filtered.forEach(sp => {
              const sCard = document.createElement('div');
              sCard.style.cssText = 'min-width: 140px; width: 140px; cursor: pointer; display: flex; flex-direction: column; gap: 8px; flex-shrink: 0;';
              
              let sImg = sp.image_url;
              if (sp.images && sp.images.length > 0) sImg = sp.images[0];
              
              sCard.innerHTML = `
                <div style="border-radius: 8px; overflow: hidden; background: rgba(0,0,0,0.3); aspect-ratio: 3/4;">
                  <img src="${sImg}" alt="${sp.name}" style="width: 100%; height: 100%; object-fit: cover; transition: transform 0.3s;" onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">
                </div>
                <div style="text-align: center;">
                  <div style="font-size: 0.9rem; color: #fff; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${sp.name}</div>
                  <div style="font-size: 0.8rem; color: var(--gold);">₹${sp.price}</div>
                </div>
              `;
              sCard.onclick = () => {
                pdModal.classList.remove('active');
                setTimeout(() => window.openProductDetails(sp), 300);
              };
              suggestionsList.appendChild(sCard);
            });
          }
        }).catch(err => {
          console.error("Failed to load suggestions", err);
          suggestionsDiv.style.display = 'none';
        });
    }

    pdModal.classList.add('active');
  };

  const addReviewBtn = document.getElementById('addReviewBtn');
  const addReviewForm = document.getElementById('addReviewForm');
  const submitReviewBtn = document.getElementById('submitReviewBtn');
  
  if (addReviewBtn) {
    addReviewBtn.addEventListener('click', () => {
      addReviewForm.style.display = addReviewForm.style.display === 'none' ? 'block' : 'none';
      if (currentUser && currentUser.name) {
        document.getElementById('reviewName').value = currentUser.name;
      }
    });
  }
  
  if (submitReviewBtn) {
    submitReviewBtn.addEventListener('click', () => {
      const name = document.getElementById('reviewName').value;
      const rating = document.getElementById('reviewRating').value;
      const comment = document.getElementById('reviewComment').value;
      
      if (!name || !rating || !comment) return alert("Please fill all fields.");
      
      const newReview = { user: name, rating: parseInt(rating), comment: comment };
      
      // Update local state for immediate feedback
      if (!selectedProduct.reviews) selectedProduct.reviews = [];
      selectedProduct.reviews.unshift(newReview);
      renderReviews(selectedProduct.reviews);
      
      addReviewForm.style.display = 'none';
      document.getElementById('reviewRating').value = '';
      document.getElementById('reviewComment').value = '';
      
      // Send to backend
      fetch(`/api/products/${selectedProduct.id}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newReview)
      }).catch(err => console.error("Failed to save review to backend", err));
      
      alert("Review submitted successfully!");
    });
  }

  // Submit Request / Add to Cart Action
  const pdRequestBtn = document.getElementById('pdRequestBtn');
  if (pdRequestBtn) {
    pdRequestBtn.addEventListener('click', () => {
      const isUnstitched = (selectedProduct.collection_id === 8) || 
        (selectedProduct.name && selectedProduct.name.toLowerCase().includes('unstitched')) ||
        (selectedProduct.sizes && selectedProduct.sizes.some(s => (typeof s === 'object' ? s.name : s).toLowerCase().includes('unstitched'))) || 
        (!selectedProduct.sizes || selectedProduct.sizes.length === 0);

      if (isUnstitched) {
        selectedSize = 'Unstitched';
        selectedColor = 'Unstitched';
      } else {
        let colorsArr = [];
        if (selectedProduct && selectedProduct.colors) {
          try { colorsArr = typeof selectedProduct.colors === 'string' ? JSON.parse(selectedProduct.colors) : selectedProduct.colors; } catch(e) {}
        }
        colorsArr = colorsArr.filter(c => c && (typeof c === 'string' ? c.toLowerCase() !== 'default' && c.toLowerCase() !== 'unstitched' : c.name && c.name.toLowerCase() !== 'default' && c.name.toLowerCase() !== 'unstitched'));
        
        if (colorsArr.length > 0 && !selectedColor) return alert('Please select a color variant.');
        if (!selectedSize) return alert('Please select a size.');
      }

      submitRequest();
    });
  }

  function submitRequest() {
    const pdRequestBtn = document.getElementById('pdRequestBtn');
    const originalText = pdRequestBtn.innerHTML;
    pdRequestBtn.innerHTML = '<span><i class="fas fa-spinner fa-spin"></i> Adding to Cart...</span>';
    
    fetch('/api/requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getUserAuthHeaders() },
      body: JSON.stringify({
        user_id: currentUser.id,
        product_id: selectedProduct.id,
        size: selectedQuantity > 1 ? `${selectedSize} | Qty: ${selectedQuantity}` : selectedSize,
        color: selectedColor || 'Default'
      })
    }).then(r => {
      if (r.status === 401) {
        handleSessionTerminated();
        return null;
      }
      return r.json();
    }).then(res => {
      if (!res) return;
      if (res.error) {
        pdRequestBtn.innerHTML = originalText;
        return alert(res.error);
      }
      
      // Success Feedback
      pdRequestBtn.innerHTML = '<span><i class="fas fa-check-circle"></i> Added to Cart!</span>';
      pdRequestBtn.style.backgroundColor = '#25D366';
      pdRequestBtn.style.borderColor = '#25D366';
      
      updateMyRequestsBadge();

      // Request browser notification permission so client can get push alerts
      if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission().catch(() => {});
      }
      
      setTimeout(() => {
        pdModal.classList.remove('active');
        setTimeout(() => {
          pdRequestBtn.innerHTML = originalText;
          pdRequestBtn.style.backgroundColor = '';
          pdRequestBtn.style.borderColor = '';
          // Open Cart automatically so client can immediately place WhatsApp order
          openRequestsModal();
        }, 400);
      }, 700);
    }).catch(() => {
      pdRequestBtn.innerHTML = originalText;
      alert("Something went wrong.");
    });
  }

  // 4. Requests & Razorpay Flow
  window.openRequestsModal = () => {
    if (!currentUser) {
      return alert("Please login or sign up first to view your requests.");
    }
    const list = document.getElementById('checkoutItemsList');
    const details = document.getElementById('checkoutDetails');
    const totalPrice = document.getElementById('checkoutTotalPrice');
    const payBtn = document.getElementById('checkoutPayBtn');
    const testPayBtn = document.getElementById('testPayBtn');
    
    // Address Setup
    const addrSelect = document.getElementById('cartAddressSelect');
    const newAddrForm = document.getElementById('cartNewAddressForm');
    
    while(addrSelect.options.length > 2) { addrSelect.remove(2); }
    let addresses = [];
    if (currentUser.address) {
      try { addresses = JSON.parse(currentUser.address); } catch(e) {}
      if (!Array.isArray(addresses)) addresses = [currentUser.address];
    }
    addresses.forEach(addr => {
      const opt = document.createElement('option');
      opt.value = addr;
      opt.text = addr;
      addrSelect.add(opt);
    });
    
    if (addresses.length > 0) {
      addrSelect.selectedIndex = 2; // select first saved
    } else {
      addrSelect.selectedIndex = 1; // select "new"
    }
    
    newAddrForm.style.display = (addrSelect.value === 'new') ? 'flex' : 'none';
    addrSelect.onchange = () => { newAddrForm.style.display = (addrSelect.value === 'new') ? 'flex' : 'none'; };

    const locBtn = document.getElementById('cartBtnUseLocation');
    if (locBtn) {
      locBtn.onclick = () => {
        if (!navigator.geolocation) return alert("Geolocation not supported.");
        locBtn.innerHTML = 'Locating...';
        navigator.geolocation.getCurrentPosition(pos => {
          fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`)
            .then(r => r.json()).then(data => {
              locBtn.innerHTML = '<i class="fas fa-map-marker-alt"></i> Use Current Location';
              if (data.address) {
                document.getElementById('cartHouseNo').value = data.address.house_number || '';
                document.getElementById('cartStreet').value = data.address.road || data.address.suburb || data.display_name.split(',')[0];
                document.getElementById('cartCity').value = data.address.city || data.address.town || data.address.county || '';
                document.getElementById('cartPincode').value = data.address.postcode || '';
              }
            }).catch(() => { locBtn.innerHTML = 'Use Current Location'; });
        }, () => { locBtn.innerHTML = 'Use Current Location'; });
      };
    }

    const validateAndSaveAddress = (callback) => {
      if (addrSelect.value === 'new') {
        const house = document.getElementById('cartHouseNo').value.trim();
        const street = document.getElementById('cartStreet').value.trim();
        const landmark = document.getElementById('cartLandmark').value.trim();
        const city = document.getElementById('cartCity').value.trim();
        const pin = document.getElementById('cartPincode').value.trim();
        const phone = document.getElementById('cartPhone') ? document.getElementById('cartPhone').value.trim() : '';
        
        if (!house || !street || !city || !pin || !phone) {
          return alert("Please fill all required address fields, including your mobile/phone number.");
        }
        
        const newAddr = `${house} ${street}, ${landmark ? 'Near '+landmark+', ' : ''}${city} - ${pin} (Ph: ${phone})`;
        addresses.push(newAddr);
        const addressArrStr = JSON.stringify(addresses);
        
        fetch('/api/user/address', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getUserAuthHeaders() },
          body: JSON.stringify({ user_id: currentUser.id, name: currentUser.name, address: addressArrStr })
        }).then(r => {
          if (r.status === 401) {
            handleSessionTerminated();
            return;
          }
          currentUser.address = addressArrStr;
          localStorage.setItem('az_user', JSON.stringify(currentUser));
          callback(newAddr);
        });
      } else if (!addrSelect.value) {
        alert("Please select or add a shipping address.");
      } else {
        callback(addrSelect.value);
      }
    };

    const cartSaveAddressBtn = document.getElementById('cartSaveAddressBtn');
    if (cartSaveAddressBtn) {
      cartSaveAddressBtn.onclick = () => {
        validateAndSaveAddress((savedAddr) => {
          while(addrSelect.options.length > 2) { addrSelect.remove(2); }
          addresses.forEach(addr => {
            const opt = document.createElement('option');
            opt.value = addr;
            opt.text = addr;
            addrSelect.add(opt);
          });
          addrSelect.value = savedAddr;
          newAddrForm.style.display = 'none';
          alert("Shipping address saved successfully!");
        });
      };
    }
    
    list.innerHTML = '<p style="padding: 20px;">Loading...</p>';
    document.getElementById('requestsModal').classList.add('active');
    
    fetch(`/api/requests?user_id=${currentUser.id}`, {
      headers: getUserAuthHeaders()
    })
      .then(r => {
        if (r.status === 401) {
          handleSessionTerminated();
          return null;
        }
        return r.json();
      })
      .then(allReqs => {
        if (!allReqs) return;
        updateMyRequestsBadge();
        const reqs = allReqs.filter(r => !['paid', 'shipped', 'delivered'].includes(r.status));
        list.innerHTML = '';
        if (reqs.length === 0) {
          list.innerHTML = `<div class="step"><span>Your cart is empty</span><p>Select your favorite pieces to order directly via WhatsApp.</p></div>`;
          details.innerHTML = '<span>Subtotal</span><span>₹0</span><span>Shipping</span><span>Free</span><span>Total</span><span>₹0</span>';
          totalPrice.innerText = '₹0';
          payBtn.style.display = 'none';
          if (testPayBtn) testPayBtn.style.display = 'none';
          return;
        }

        let total = 0;
        let payIds = [];
        reqs.forEach(r => {
          let statusText = `<span style="color: #25D366; font-weight: 600;"><i class="fas fa-check-circle"></i> In Cart (Ready to Order)</span>`;
          
          const qtyMatch = (r.size || '').match(/\| Qty: (\d+)/);
          const reqQty = qtyMatch ? parseInt(qtyMatch[1], 10) : 1;
          total += (r.price * reqQty);
          payIds.push(r.id);
          
          let extraInfo = '';
          if (r.status === 'declined') {
            statusText = `<span style="color: #f44336; font-weight: 600;">EXPIRED</span>`;
            extraInfo = `<div style="margin-top: 10px; font-size: 0.85rem; color: #ff9800; line-height: 1.4;">
              Join our <a href="https://chat.whatsapp.com/IivXOd4K7kx1tK72XAdbZa" target="_blank" style="color: #4caf50; text-decoration: underline; font-weight: bold;">WhatsApp Community</a> to stay updated on restocks!
            </div>`;
          }

          const isItemUnstitched = (r.size || '').toLowerCase().includes('unstitched') || (r.product_name || '').toLowerCase().includes('unstitched') || (r.color || '').toLowerCase() === 'unstitched';
          const sizeDisplay = isItemUnstitched 
            ? `Type: <strong>Unstitched Suit (Free Size)${reqQty > 1 ? ` &bull; Qty: ${reqQty}` : ''}</strong>`
            : `Size/Qty: <strong>${r.size}</strong>`;

          let reqImg = r.image_url || '/images/col_daily.png';
          try {
            if (reqImg.startsWith('[')) {
              const arr = JSON.parse(reqImg);
              if (Array.isArray(arr) && arr.length > 0) reqImg = arr[0];
            }
          } catch(e) {}
          
          list.innerHTML += `
            <div class="step" style="position: relative; display: flex; gap: 15px; align-items: center; padding: 15px; margin-bottom: 15px; border-radius: 12px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); box-shadow: 0 4px 15px rgba(0,0,0,0.2);">
              <img src="${reqImg}" alt="${r.product_name}" style="width: 70px; height: 90px; object-fit: cover; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); flex-shrink: 0;">
              <div style="flex: 1; min-width: 0; text-align: left; padding-right: 28px;">
                <span style="display: block; font-weight: 600; color: var(--gold); font-size: 1.05rem; margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${r.product_name}</span>
                <p style="margin: 0 0 5px 0; font-size: 0.9rem; opacity: 0.9;">${sizeDisplay} &bull; <strong style="color: var(--gold);">₹${r.price * reqQty}</strong></p>
                <div><span style="font-size: 0.8rem; opacity: 0.7;">Status: </span>${statusText}</div>
                ${extraInfo}
              </div>
              <button onclick="removeRequest(${r.id})" style="position: absolute; right: 14px; top: 14px; background: transparent; border: none; color: #ff5252; cursor: pointer; font-size: 1.15rem; transition: 0.2s;" title="Remove Item">
                <i class="fas fa-trash-alt"></i>
              </button>
            </div>
          `;
        });
        
        details.innerHTML = `<span>Subtotal</span><span>₹${total}</span><span>Shipping</span><span>Free Express</span><span>Total</span><span>₹${total}</span>`;
        totalPrice.innerText = `₹${total}`;
        
        if (total > 0) {
          payBtn.style.display = 'flex';
          if (testPayBtn) testPayBtn.style.display = 'none';
          
          payBtn.onclick = () => {
            validateAndSaveAddress((savedAddressStr) => {
              const origPayText = payBtn.innerHTML;
              payBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Connecting to WhatsApp...';
              payBtn.disabled = true;

              fetch('/api/orders/whatsapp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...getUserAuthHeaders() },
                body: JSON.stringify({
                  req_ids: payIds.join(','),
                  shipping_address: savedAddressStr
                })
              })
              .then(r => r.json())
              .then(res => {
                payBtn.innerHTML = origPayText;
                payBtn.disabled = false;

                const orderId = res.orderId || ('AZ-WA-' + Math.floor(100000 + Math.random() * 900000));

                // Detailed WhatsApp Message
                let itemsSummary = reqs.map((r, i) => {
                  const qtyMatch = (r.size || '').match(/\| Qty: (\d+)/);
                  const reqQty = qtyMatch ? parseInt(qtyMatch[1], 10) : 1;
                  const cleanSize = (r.size || '').replace(/\| Qty: \d+/, '').trim();
                  let colorName = (r.color || 'Default').split(' | ')[0];
                  const isItemUnstitched = cleanSize.toLowerCase().includes('unstitched') || (r.product_name || '').toLowerCase().includes('unstitched') || colorName.toLowerCase() === 'unstitched';

                  if (isItemUnstitched) {
                    return `🛍️ *Item ${i + 1}:* ${r.product_name}\n   • *Type:* Unstitched Suit (Free Size)\n   • *Quantity:* ${reqQty}\n   • *Price:* ₹${r.price * reqQty}`;
                  } else {
                    let colorLine = (colorName && colorName.toLowerCase() !== 'default') ? `\n   • *Variant/Color:* ${colorName}` : '';
                    return `🛍️ *Item ${i + 1}:* ${r.product_name}${colorLine}\n   • *Size:* ${cleanSize}\n   • *Quantity:* ${reqQty}\n   • *Price:* ₹${r.price * reqQty}`;
                  }
                }).join('\n\n');

                const clientName = (currentUser && currentUser.name) ? currentUser.name : 'Valued Client';
                const clientPhone = (currentUser && currentUser.phone) ? currentUser.phone : '';

                const waMsg = 
`✨ *NEW ORDER - AZ FASHION* ✨
━━━━━━━━━━━━━━━━━━━━━
👤 *Client Name:* ${clientName}
📞 *Contact Number:* ${clientPhone}
📍 *Shipping Address:*
${savedAddressStr}
━━━━━━━━━━━━━━━━━━━━━
📋 *ORDER DETAILS:*

${itemsSummary}

━━━━━━━━━━━━━━━━━━━━━
💰 *Order Total:* ₹${total} (Complimentary Shipping)
🔖 *Reference ID:* #${orderId}
━━━━━━━━━━━━━━━━━━━━━
💬 _"Assalamu Alaikum / Hello AZ Fashion! I have placed this order on your boutique website. Please confirm availability and guide me with order completion."_`;

                // Close cart modal
                document.getElementById('requestsModal').classList.remove('active');

                // Open WhatsApp directly
                const cleanNumber = '918210634488';
                const waUrl = `https://wa.me/${cleanNumber}?text=${encodeURIComponent(waMsg)}`;
                window.open(waUrl, '_blank');

                // Show confirmation modal
                const confModal = document.getElementById('orderConfirmationModal');
                if (confModal) {
                  document.getElementById('confirmOrderId').innerText = orderId;
                  confModal.classList.add('active');
                }
                updateMyRequestsBadge();
              })
              .catch(err => {
                payBtn.innerHTML = origPayText;
                payBtn.disabled = false;
                console.error('WhatsApp order error:', err);
                alert('Could not process order. Please try again or reach out directly on WhatsApp.');
              });
            });
          };
        } else {
          payBtn.style.display = 'none';
          if (testPayBtn) testPayBtn.style.display = 'none';
        }
      });
  };

  window.removeRequest = (reqId) => {
    if (!confirm("Are you sure you want to remove this request?")) return;
    
    fetch(`/api/requests/${reqId}`, {
      method: 'DELETE',
      headers: getUserAuthHeaders()
    }).then(r => {
      if (r.status === 401) {
        handleSessionTerminated();
        return null;
      }
      return r.json();
    }).then(res => {
      if (!res) return;
      if (res.error) return alert(res.error);
      updateMyRequestsBadge();
      openRequestsModal(); // Refresh modal
    }).catch(err => {
      console.error(err);
      alert("Failed to delete request");
    });
  };

  window.initRazorpayCheckout = (amount, reqIds, shippingAddress) => {
    alert("Initiating secure checkout... Please wait.");
    fetch('/api/razorpay/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getUserAuthHeaders() },
      body: JSON.stringify({ amount, req_ids: reqIds })
    }).then(r => {
      if (r.status === 401) {
        handleSessionTerminated();
        return null;
      }
      return r.json();
    }).then(order => {
      if (!order) return;
      if (order.error) {
        return alert("Order Creation Error: " + order.error);
      }
      
      fetch('/api/razorpay/config').then(res => res.json()).then(conf => {
        const options = {
          "key": conf.key_id,
          "amount": order.amount,
          "currency": "INR",
          "name": "AZ Fashion",
          "description": "Premium Ethnic Wear",
          "order_id": order.id,
          "handler": function (response) {
            fetch('/api/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...getUserAuthHeaders() },
              body: JSON.stringify({
                req_ids: reqIds,
                shipping_address: shippingAddress,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature
              })
            }).then(r => {
              if (r.status === 401) {
                handleSessionTerminated();
                return null;
              }
              return r.json();
            }).then(verifyRes => {
              if (!verifyRes) return;
              if (verifyRes.error) {
                alert('Payment Verification Failed: ' + verifyRes.error);
              } else {
                document.getElementById('requestsModal').classList.remove('active');
                const confModal = document.getElementById('orderConfirmationModal');
                document.getElementById('confirmOrderId').innerText = verifyRes.orderId || response.razorpay_order_id;
                confModal.classList.add('active');
                updateMyRequestsBadge();
              }
            });
          },
          "prefill": {
            "name": currentUser ? currentUser.name : '',
            "email": currentUser ? currentUser.email : ''
          },
          "theme": {
            "color": "#d4af37" // gold
          }
        };
        const rzp1 = new window.Razorpay(options);
        rzp1.on('payment.failed', function (response){
          alert("Payment Failed: " + response.error.description);
        });
        rzp1.open();
      }).catch(err => alert("Error loading payment configuration"));
    }).catch(err => {
      alert("Network Error: " + err.message);
    });
  };

});
