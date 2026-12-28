// Private Google Apps Script project. Run probarConexion before activarAvisos.
const PROJECT = 'wolno-ee25d';
const DOCUMENTS = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents';
const ACCOUNTS = 'https://identitytoolkit.googleapis.com/v1/projects/' + PROJECT + '/accounts:lookup';
const CURSOR = 'replyEmailCursor';
const HANDLER = 'revisarRespuestas';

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
  const response = UrlFetchApp.fetch(url, options);
  const code = response.getResponseCode();
  if (optional && code === 404) return null;
  if (code !== 200) {
    const api = url === ACCOUNTS ? 'Firebase Authentication' : 'Firestore';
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

function activarAvisos() {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    probarConexion();
    const properties = PropertiesService.getScriptProperties();
    if (!properties.getProperty(CURSOR)) {
      // Use the Firestore clock. Never send notifications for the historic archive.
      const result = request_(DOCUMENTS + ':runQuery', {
        structuredQuery: { from: [{ collectionId: 'comentario' }], limit: 1 }
      });
      if (!result[0].readTime) throw new Error('Missing Firestore timestamp.');
      properties.setProperty(CURSOR, JSON.stringify([{ timestampValue: result[0].readTime }]));
    }
    const triggers = ScriptApp.getProjectTriggers().filter(trigger => trigger.getHandlerFunction() === HANDLER);
    if (!triggers.length) ScriptApp.newTrigger(HANDLER).timeBased().everyMinutes(15).create();
    console.log('Reply emails enabled. The existing cursor was preserved.');
  } finally {
    lock.releaseLock();
  }
}

function replyLink_(section, id) {
  const [type, group, item] = section.split(':');
  const site = 'https://wolno.art/pages/';
  const hash = '#comment-' + encodeURIComponent(id);
  if (type === 'wiki' && (group === 'personaje' || group === 'comic') && /^[a-z-]+$/.test(item)) {
    return site + 'wiki/' + (group === 'personaje' ? 'characters' : 'comics') + '/' + item + hash;
  }
  if (type !== 'comic' || !/^[a-z-]+$/.test(group) || !/^(all|ch\d+)$/.test(item)) {
    throw new Error('Invalid comment section.');
  }
  const mode = item === 'all' ? 'all' : 'chapter';
  return site + 'reader?comic=' + group + '&display=' + mode + (mode === 'all' ? '' : '&chapter=' + item) + hash;
}

function notification_(doc) {
  const reply = doc.fields;
  const parentId = reply.respuesta?.stringValue;
  const section = reply.seccionId?.stringValue;
  const sender = reply.userId?.stringValue;
  if (!parentId || !section || !sender) return null;
  const parent = fields_('comentario', parentId);
  const recipient = parent?.userId?.stringValue;
  if (!recipient || recipient === sender || parent.seccionId?.stringValue !== section) return null;
  const preferences = fields_('preferencias', recipient);
  if (preferences?.emailRespuestas?.booleanValue === false) return null;
  const user = fields_('user', recipient);
  if (user?.baneado?.booleanValue !== false) return null;
  const account = account_(recipient);
  if (!account?.email || !account.emailVerified || account.disabled) return null;
  const author = fields_('perfiles', sender)?.nombreUsuario?.stringValue || 'Someone';
  const link = replyLink_(section, doc.name.split('/').pop());
  return {
    to: account.email,
    name: 'wolno.art',
    subject: 'New reply on wolno.art',
    body: author + ' replied to your comment.\n\n' + link +
      '\n\nTo stop receiving reply emails, turn them off in My Profile:\nhttps://wolno.art/pages/auth/profile'
  };
}

function revisarRespuestas() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const properties = PropertiesService.getScriptProperties();
    const cursor = properties.getProperty(CURSOR);
    if (!cursor) throw new Error('Run activarAvisos first.');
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
      const message = notification_(doc);
      if (message) {
        if (MailApp.getRemainingDailyQuota() < 1) break;
        MailApp.sendEmail(message);
        sent++;
      }
      // Advance only after a successful delivery or an intentional skip.
      properties.setProperty(CURSOR, JSON.stringify([doc.fields.fecha, { referenceValue: doc.name }]));
    }
    console.log('Reply emails sent: ' + sent);
  } finally {
    lock.releaseLock();
  }
}
