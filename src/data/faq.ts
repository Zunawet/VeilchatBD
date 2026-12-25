export type FaqTopic = 'General' | 'Account' | 'Chats' | 'Groups';
export const FAQ_TOPICS: FaqTopic[] = ['General', 'Account', 'Chats', 'Groups'];

export type Faq = { topic: FaqTopic; q: string; intro?: string; steps?: string[]; outro?: string };

/** Help Center content (real answers for this app; the Figma copy describes a phone-number signup we don't use). */
export const FAQ: Faq[] = [
  {
    topic: 'General',
    q: 'How do I create a new account?',
    intro: 'To create a new account, follow these steps:',
    steps: [
      'If you are signed in, open the Profile or More tab and tap Logout.',
      'On the Login screen, tap "Register".',
      'Enter your name, email address and a password of at least 8 characters, or tap "Continue with Google".',
      'Open the verification link we email you. Google accounts are verified already.',
      'The app continues by itself once the link is opened. You can also tap "Skip for now" and verify later.',
    ],
    outro: 'If the email doesn’t arrive, check your spam folder or tap "Resend email" on the verification screen.',
  },
  {
    topic: 'General',
    q: 'How do I add a friend?',
    intro: 'Two ways:',
    steps: [
      'By email: tap "+" → Add Friend and type your friend’s full email address. They must have signed in to Veilchat at least once.',
      'By invite link: open More → Invite Friends and send your link. When your friend opens it, you appear in their chats.',
      'Friends whose email is not verified yet are marked "Unverified".',
    ],
  },
  {
    topic: 'General',
    q: 'Can I try chatting without a second phone?',
    intro: 'Yes — use two browser windows on a computer:',
    steps: [
      'Window 1: open the Veilchat web link and register account A.',
      'Window 2: open a private/incognito window (Ctrl+Shift+N), open the same link and register account B with a different email.',
      'In window 1 go to More → Invite Friends and copy the link shown at the bottom.',
      'Paste that link into the address bar of window 2. Account A opens as a chat. Send a message.',
      'Window 1 shows account B in Chats with the message. Reply to see ticks, typing and read receipts.',
    ],
    outro: 'Or skip the link: in window 2 tap "+" → Add Friend and type account A’s email.',
  },
  {
    topic: 'General',
    q: 'Who can read my messages?',
    intro:
      'Only you and the person you are talking to. Every message is encrypted on your phone with your contact’s key before it is sent. Relays that carry offline messages see only encrypted data. We do not run a message server.',
  },
  {
    topic: 'General',
    q: 'Why do some messages show one tick for a while?',
    intro:
      'One tick means the encrypted message left your phone. It turns into two ticks when your contact’s app receives it, and blue when they open the chat. If your contact is offline, the message waits on public relays (up to 30 days) and is delivered as soon as they come online.',
  },
  {
    topic: 'Account',
    q: 'I forgot my password. How do I reset it?',
    steps: ['On the Login screen, type your email.', 'Tap "Forgot Password?".', 'Open the email we send and choose a new password.', 'Sign in with the new password.'],
  },
  {
    topic: 'Account',
    q: 'I’m having trouble logging in to my account. How can I resolve this?',
    steps: [
      'Check that the email is spelled correctly.',
      'Password accounts must verify their email first — look for our email and open the link.',
      'If you registered with Google, use "Continue with Google" instead of a password.',
      'Still stuck? Reset your password from the Login screen.',
    ],
  },
  {
    topic: 'Account',
    q: 'How do I change my profile picture?',
    steps: ['Open the Profile tab.', 'Tap the pen badge on your photo.', 'Pick a photo and crop it.'],
    outro: 'Your photo stays on your phone and in your encrypted backup, so it comes back after you log in again. Your name and phone number are shared with your contacts when you chat.',
  },
  {
    topic: 'Account',
    q: 'How do I lock the app with a PIN or my fingerprint?',
    steps: ['Open More → Security.', 'Turn on PIN Security and choose a 4-digit PIN, and/or turn on Face Recognition or Fingerprint Security.', 'Next time you open Veilchat it asks for your PIN or biometrics.'],
  },
  {
    topic: 'Chats',
    q: 'How do I add a friend?',
    steps: [
      'Tap "+" at the top of the Chats tab and choose Add Friend.',
      'Type your friend’s exact email address. Verified Veilchat users appear in the list.',
      'Or share your invite link from More → Invite Friends — anyone who opens it can chat with you.',
    ],
  },
  {
    topic: 'Chats',
    q: 'How does the "Seen" feature work?',
    intro: 'When your contact opens the chat, their app sends an encrypted read receipt and your ticks turn blue. In groups, ticks turn blue once every member has read the message.',
  },
  {
    topic: 'Chats',
    q: 'Can I hide message previews in the chat list?',
    intro: 'Yes. Turn on More → Hide Chat History. The list then shows only names and times; your chats are not deleted.',
  },
  {
    topic: 'Groups',
    q: 'How do I create a new chat group?',
    steps: ['Tap "+" on the Chats or Groups tab and choose Create Group.', 'Type a group name.', 'Tap "Add members to group" and select friends.', 'Tap Create Group.'],
    outro: 'Groups can have up to 50 members. Every message is encrypted separately for each member.',
  },
  {
    topic: 'Groups',
    q: 'Who can add or remove group members?',
    intro: 'The person who created the group is its admin and can rename it, add members and remove members. If the admin leaves, another member becomes admin automatically.',
  },
  {
    topic: 'Groups',
    q: 'How do I leave a group?',
    steps: ['Open the group chat.', 'Tap the group name at the top to open Group Information.', 'Tap Leave Group at the bottom.'],
    outro: 'You keep the history on your phone but stop receiving new messages.',
  },
];
