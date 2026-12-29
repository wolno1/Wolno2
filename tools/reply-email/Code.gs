// Private Google Apps Script project. Run probarConexion before activarAvisos.
const PROJECT = 'wolno-ee25d';
const DOCUMENTS = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents';
const ACCOUNTS = 'https://identitytoolkit.googleapis.com/v1/projects/' + PROJECT + '/accounts:lookup';
const MESSAGING = 'https://fcm.googleapis.com/v1/projects/' + PROJECT + '/messages:send';
const PUSH_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const CURSOR = 'replyEmailCursor';
const PUSH_CURSOR = 'replyPushCursor';
const HANDLER = 'revisarRespuestas';

function accessIssue_(response) {
  let error;
  try {
    error = JSON.parse(response.getContentText()).error;
  } catch {
    return 'PERMISSION_DENIED';
  }
  const info = (error?.details || []).find(detail => detail['@type'] === 'type.googleapis.com/google.rpc.ErrorInfo');
  const reason = info?.reason;
  const message = error?.message || '';
  if (reason === 'SERVICE_DISABLED' || /has not been used in project|API.*disabled/i.test(message)) {
    return 'SERVICE_DISABLED';
  }
  if (reason === 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' || /insufficient authentication scopes/i.test(message)) {
    return 'ACCESS_TOKEN_SCOPE_INSUFFICIENT';
  }
  if (reason === 'USER_PROJECT_DENIED' || /serviceusage\.services\.use|permission to use project/i.test(message)) {
    return 'USER_PROJECT_DENIED';
  }
  if (/firebaseauth\.users\.get/.test(message) || info?.metadata?.permission === 'firebaseauth.users.get') {
    return 'firebaseauth.users.get';
  }
  return 'PERMISSION_DENIED';
}

function request_(url, payload, optional) {
  const options = {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true,
    followRedirects: false
  };
  if (payload) {
    options.method = 'post';
    options.contentType = 'application/json';
    options.payload = JSON.stringify(payload);
  }
  let response = UrlFetchApp.fetch(url, options);
  let code = response.getResponseCode();
  // Apps Script may attribute the API call to its own Cloud project.
  if (code === 403 && (url === ACCOUNTS || url === MESSAGING) && accessIssue_(response) === 'SERVICE_DISABLED') {
    options.headers['X-Goog-User-Project'] = PROJECT;
    response = UrlFetchApp.fetch(url, options);
    code = response.getResponseCode();
  }
  if (optional && code === 404) return null;
  if (code !== 200) {
    const api = url === MESSAGING ? 'Firebase Cloud Messaging' : url === ACCOUNTS ? 'Firebase Authentication' : 'Firestore';
    if (code === 403) {
      const issue = accessIssue_(response);
      const help = {
        SERVICE_DISABLED: 'Check the ' + api + ' API in wolno-ee25d.',
        USER_PROJECT_DENIED: 'Check serviceusage.services.use in wolno-ee25d.',
        ACCESS_TOKEN_SCOPE_INSUFFICIENT: 'Authorize the OAuth scopes in appsscript.json again.',
        'firebaseauth.users.get': 'Check the Identity Toolkit Viewer role in wolno-ee25d.',
        PERMISSION_DENIED: url === MESSAGING
          ? 'Check cloudmessaging.messages.create in wolno-ee25d.'
          : 'Check that the account running the script has the required IAM roles in wolno-ee25d.'
      };
      throw new Error(api + ' HTTP 403 [' + issue + ']. ' + help[issue]);
    }
    throw new Error(api + ' returned HTTP ' + code + '. Check API access and project permissions.');
  }
  return JSON.parse(response.getContentText());
}

function fields_(collection, id) {
  if (!id || id.includes('/')) throw new Error('Invalid document ID.');
  const doc = request_(DOCUMENTS + '/' + collection + '/' + encodeURIComponent(id), null, true);
  return doc ? doc.fields : null;
}

function account_(uid) {
  const result = request_(ACCOUNTS, { localId: [uid] });
  return (result.users || []).find(user => user.localId === uid);
}

function probarConexion() {
  const result = request_(DOCUMENTS + ':runQuery', {
    structuredQuery: { from: [{ collectionId: 'perfiles' }], limit: 1 }
  });
  const doc = result[0].document;
  if (!doc || !account_(doc.name.split('/').pop())) {
    throw new Error('No matching profile and Authentication account were found.');
  }
  console.log('Firestore and Authentication OK. Remaining email recipients today: ' + MailApp.getRemainingDailyQuota());
  console.log('No email sent.');
}

function probarPush() {
  // Request missing consent in the editor before obtaining the access token.
  ScriptApp.requireScopes(ScriptApp.AuthMode.FULL, [PUSH_SCOPE]);
  const key = fields_('configuracion', 'notificaciones')?.vapidKey?.stringValue;
  if (!key || !/^[A-Za-z0-9_-]{87}$/.test(key)) {
    throw new Error('Set the public Web Push key in configuracion/notificaciones as vapidKey.');
  }
  request_(MESSAGING, {
    validate_only: true,
    message: { topic: 'wolno-validation', notification: { title: 'wolno.art', body: 'Test' } }
  });
  console.log('Firebase Cloud Messaging OK. No notification sent.');
}

function activarAvisos() {
  probarConexion();
  activate_(CURSOR);
}

function activarPush() {
  probarPush();
  activate_(PUSH_CURSOR);
}

// A real delivery test for the webmaster only. Does not advance the reply cursor.
function probarPushReal() {
  probarPush();
  const rows = request_(DOCUMENTS + ':runQuery', {
    structuredQuery: {
      from: [{ collectionId: 'user' }],
      where: { fieldFilter: {
        field: { fieldPath: 'foto' }, op: 'EQUAL', value: { stringValue: 'Portraits/Aws.jpg' }
      } },
      limit: 2
    }
  });
  const owners = rows.filter(row => row.document);
  if (owners.length !== 1) throw new Error('Expected a single webmaster account.');
  const recipient = owners[0].document.name.split('/').pop();
  const result = sendDevices_(recipient, 'Test notification from wolno.art',
    'https://wolno.art/pages/auth/profile', 'wolno-test');
  if (!result.devices) throw new Error('No registered devices. Enable browser notifications in My Profile.');
  if (!result.sent) throw new Error('No active registrations. Disable and enable notifications again in My Profile.');
  console.log('FCM accepted the test for ' + result.sent + ' of ' + result.devices + ' devices.');
  if (!PropertiesService.getScriptProperties().getProperty(PUSH_CURSOR)) {
    console.warn('Automatic reply notifications are off. Run activarPush.');
  }
}

function activate_(cursorKey) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const properties = PropertiesService.getScriptProperties();
    if (!properties.getProperty(cursorKey)) {
      // Use the Firestore clock. Never send notifications for the historic archive.
      const result = request_(DOCUMENTS + ':runQuery', {
        structuredQuery: { from: [{ collectionId: 'comentario' }], limit: 1 }
      });
      if (!result[0].readTime) throw new Error('Missing Firestore timestamp.');
      properties.setProperty(cursorKey, JSON.stringify([{ timestampValue: result[0].readTime }]));
    }
    const triggers = ScriptApp.getProjectTriggers().filter(trigger => trigger.getHandlerFunction() === HANDLER);
    if (!triggers.length) ScriptApp.newTrigger(HANDLER).timeBased().everyMinutes(15).create();
    console.log((cursorKey === CURSOR ? 'Reply emails' : 'Browser notifications') + ' enabled.');
  } finally {
    lock.releaseLock();
  }
}

function replyLink_(section, id) {
  const [type, group, item] = section.split(':');
  const site = 'https://wolno.art/pages/';
  const hash = '#comment-' + encodeURIComponent(id);
  if (type === 'art' && (/^drawing%2F[a-zA-Z0-9]{20}$/.test(group) ||
      /^(portfolio|notebook|wiki%2Fgallery)%2F[^/]+[.](png|jpg|jpeg|jfif|gif|webp|avif)$/.test(group))) {
    return site + 'artwork?work=' + encodeURIComponent(group) + hash;
  }
  if (type === 'wiki' && (group === 'personaje' || group === 'comic') && /^[a-z-]+$/.test(item)) {
    return site + 'wiki/' + (group === 'personaje' ? 'characters' : 'comics') + '/' + item + hash;
  }
  if (type !== 'comic' || !/^[a-z-]+$/.test(group) || !/^(all|ch\d+)$/.test(item)) {
    throw new Error('Invalid comment section.');
  }
  const mode = item === 'all' ? 'all' : 'chapter';
  return site + 'reader?comic=' + group + '&display=' + mode + (mode === 'all' ? '' : '&chapter=' + item) + hash;
}

function replyDetails_(doc) {
  const reply = doc.fields;
  const parentId = reply.respuesta?.stringValue;
  const section = reply.seccionId?.stringValue;
  const sender = reply.userId?.stringValue;
  if (!parentId || !section || !sender) return null;
  const parent = fields_('comentario', parentId);
  const recipient = parent?.userId?.stringValue;
  if (!recipient || recipient === sender || parent.seccionId?.stringValue !== section) return null;
  const user = fields_('user', recipient);
  if (user?.baneado?.booleanValue !== false) return null;
  const author = fields_('perfiles', sender)?.nombreUsuario?.stringValue || 'Someone';
  const link = replyLink_(section, doc.name.split('/').pop());
  return { recipient, author, link };
}

function notification_(doc) {
  const details = replyDetails_(doc);
  if (!details) return null;
  const { recipient, author, link } = details;
  const preferences = fields_('preferencias', recipient);
  if (preferences?.emailRespuestas?.booleanValue === false) return null;
  const account = account_(recipient);
  if (!account?.email || !account.emailVerified || account.disabled) return null;
  return {
    to: account.email,
    name: 'wolno.art',
    subject: 'New reply on wolno.art',
    body: author + ' replied to your comment.\n\n' + link +
      '\n\nTo stop receiving reply emails, turn them off in My Profile:\nhttps://wolno.art/pages/auth/profile'
  };
}

function sendPush_(doc) {
  const details = replyDetails_(doc);
  if (!details) return 0;
  const { recipient, author, link } = details;
  return sendDevices_(recipient, author + ' replied to your comment', link,
    doc.name.split('/').pop(), doc.fields.fecha.timestampValue).sent;
}

function sendDevices_(recipient, body, link, tag, replyTime) {
  const url = DOCUMENTS + '/user/' + encodeURIComponent(recipient) + '/dispositivos';
  let nextPage;
  let sent = 0;
  let devices = 0;
  do {
    const page = request_(url + (nextPage ? '?pageToken=' + encodeURIComponent(nextPage) : ''));
    for (const device of page.documents || []) {
      if (replyTime && Date.parse(device.fields.activado.timestampValue) > Date.parse(replyTime)) continue;
      devices++;
      const fid = device.name.split('/').pop();
      const response = request_(MESSAGING, {
        message: {
          fid,
          notification: { title: 'wolno.art', body },
          data: { link, tag },
          webpush: {
            notification: { icon: 'https://wolno.art/assets/images/site/icon.jpg', tag },
            fcm_options: { link }
          }
        }
      }, true);
      if (response) sent++;
      else console.warn('FCM returned 404 for a device. Re-enable notifications on that device.');
    }
    nextPage = page.nextPageToken;
  } while (nextPage);
  return { sent, devices };
}

function processReplies_(properties, cursorKey) {
    const cursor = properties.getProperty(cursorKey);
    if (!cursor) {
      if (cursorKey === PUSH_CURSOR) console.warn('Push is not active. Run activarPush.');
      return;
    }
    const results = request_(DOCUMENTS + ':runQuery', {
      structuredQuery: {
        from: [{ collectionId: 'comentario' }],
        orderBy: [
          { field: { fieldPath: 'fecha' }, direction: 'ASCENDING' },
          { field: { fieldPath: '__name__' }, direction: 'ASCENDING' }
        ],
        startAt: { values: JSON.parse(cursor), before: false },
        limit: 25
      }
    });
    let sent = 0;
    for (const row of results) {
      const doc = row.document;
      if (!doc) continue;
      if (cursorKey === PUSH_CURSOR) {
        sent += sendPush_(doc);
      } else {
        const message = notification_(doc);
        if (message) {
          if (MailApp.getRemainingDailyQuota() < 1) break;
          MailApp.sendEmail(message);
          sent++;
        }
      }
      // Advance only after a successful delivery or an intentional skip.
      properties.setProperty(cursorKey, JSON.stringify([doc.fields.fecha, { referenceValue: doc.name }]));
    }
    console.log((cursorKey === PUSH_CURSOR ? 'Browser notifications sent: ' : 'Reply emails sent: ') + sent);
}

function revisarRespuestas() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const properties = PropertiesService.getScriptProperties();
    const failures = [];
    for (const cursor of [CURSOR, PUSH_CURSOR]) {
      try {
        processReplies_(properties, cursor);
      } catch (error) {
        failures.push(error.message);
      }
    }
    if (failures.length) throw new Error(failures.join(' | '));
  } finally {
    lock.releaseLock();
  }
}
