/* Firebase web config for project finance-tracker-uc26.
   These values are public by design. Access control is in firestore.rules. */
firebase.initializeApp({
  apiKey: 'AIzaSyAVLGR2Hlksj7WEOr_HMliRCx4-Ph1BWPE',
  authDomain: 'finance-tracker-uc26.firebaseapp.com',
  projectId: 'finance-tracker-uc26',
  storageBucket: 'finance-tracker-uc26.firebasestorage.app',
  messagingSenderId: '813626922494',
  appId: '1:813626922494:web:ddeb37eb11848294bedcaf'
});

/* App Check: reCAPTCHA Enterprise (score key for umutcanceyhan.com and localhost).
   Firestore only accepts requests that carry a valid App Check token. */
firebase.appCheck().activate(
  new firebase.appCheck.ReCaptchaEnterpriseProvider('6LetQzsuAAAAAE_4Y5odtjMM0zGXdBcHVxNK11vV'),
  true
);
