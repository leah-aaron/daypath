import * as THREE from 'three';

const host = document.querySelector('#scene');
const labelHost = document.querySelector('#event-labels');
const dateTitle = document.querySelector('#date-title');
const subtitle = document.querySelector('#day-subtitle');
const eventCount = document.querySelector('#event-count');
const allDayNote = document.querySelector('#all-day-note');
const allDayEventsHost = document.querySelector('#all-day-events');
const toast = document.querySelector('#toast');
const dayMenu = document.querySelector('#day-menu');
const navToggle = document.querySelector('#nav-toggle');
const eventContextMenu = document.querySelector('#event-context-menu');
const hideEventButton = document.querySelector('#hide-event-button');
const restoreHiddenButton = document.querySelector('#restore-hidden');
const walkBackButton = document.querySelector('#walk-back');
const walkForwardButton = document.querySelector('#walk-forward');
const loadNextSevenButton = document.querySelector('#load-next-seven');
const connectCalendarButton = document.querySelector('#connect-calendar');
const googleClientId = '897956519231-tmkhk82nq4pulshcbq1pk15afr700i6t.apps.googleusercontent.com';

const hiddenStorageKey = 'daypath-hidden-events';
let hiddenStopKeys = new Set();
try {
  hiddenStopKeys = new Set(JSON.parse(localStorage.getItem(hiddenStorageKey) || '[]'));
} catch {
  hiddenStopKeys = new Set();
}

let days = [
  {
    date: new Date(2026, 9, 16),
    subtitle: 'A path through the things you have planned.',
    allDayEvents: ['Take the day as it comes'],
    events: [
      { time: '09:00 — 10:00', title: 'Coffee with friends', detail: 'Coffee shop · Heaton Moor, Stockport', color: '#d7bd8b', progress: .22, side: -1 },
      { time: '12:30 — 13:15', title: 'Meeting with Tom', detail: 'Microsoft Teams · Meeting link', color: '#a6c6b0', progress: .52, side: 1 },
      { time: '18:00', title: 'Evening Seminar', detail: 'The University of Salford', color: '#c0b2d2', progress: .83, side: -1 },
    ],
  },
  {
    date: new Date(2026, 9, 17),
    subtitle: 'Tomorrow is beginning to take shape.',
    allDayEvents: [],
    events: [
      { time: '08:30 — 09:00', title: 'Morning pages', detail: 'Start gently', color: '#d7bd8b', progress: .24, side: 1 },
      { time: '11:00 — 12:00', title: 'Studio time', detail: 'Room to think', color: '#a6c6b0', progress: .53, side: -1 },
      { time: '16:30 — 17:30', title: 'Pick up groceries', detail: 'On the way home', color: '#c0b2d2', progress: .82, side: 1 },
    ],
  },
  {
    date: new Date(2026, 9, 18),
    subtitle: 'A little space between the stops.',
    allDayEvents: ['A little space between the stops'],
    events: [
      { time: '10:00 — 11:00', title: 'Farmers market', detail: 'Wander around', color: '#d7bd8b', progress: .27, side: -1 },
      { time: '14:00 — 15:30', title: 'Read in the park', detail: 'Nothing urgent', color: '#a6c6b0', progress: .63, side: 1 },
    ],
  },
];
const sampleDays = days;
let googleTokenClient = null;
let googleAccessToken = null;
let googleCalendars = [];
let googleCalendarMode = false;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(56, 1, .1, 100);
// Low, near-path viewpoint; keep the same shallow downward gaze into the distance.
camera.position.set(0, .5, 8.2);
camera.lookAt(0, .36, -8.5);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
host.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight('#ffffff', '#999999', 2.0));
const keyLight = new THREE.DirectionalLight('#ffffff', 2.2);
keyLight.position.set(-5, 10, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -14;
keyLight.shadow.camera.right = 14;
keyLight.shadow.camera.top = 12;
keyLight.shadow.camera.bottom = -32;
scene.add(keyLight);

const routePoints = [
  new THREE.Vector3(0, .01, 7),
  new THREE.Vector3(0, .01, 3),
  new THREE.Vector3(0, .01, -1),
  new THREE.Vector3(0, .01, -5),
  new THREE.Vector3(0, .01, -10),
  new THREE.Vector3(0, .01, -16),
  new THREE.Vector3(0, .01, -22),
  new THREE.Vector3(0, .01, -27),
];
const route = new THREE.CatmullRomCurve3(routePoints);
const routeGroup = new THREE.Group();
scene.add(routeGroup);

function makeRibbon(curve, width, color, y) {
  const segments = 180;
  const vertices = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    const left = p.clone().addScaledVector(side, width / 2);
    const right = p.clone().addScaledVector(side, -width / 2);
    vertices.push(left.x, y, left.z, right.x, y, right.z);
    uvs.push(0, t * 18, 1, t * 18);
    if (i < segments) {
      const n = i * 2;
      indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: .92, side: THREE.DoubleSide }));
  mesh.receiveShadow = true;
  return mesh;
}

const pathLine = new THREE.Mesh(
  new THREE.TubeGeometry(route, 220, .012, 5, false),
  new THREE.MeshBasicMaterial({ color: '#777777', transparent: true, opacity: .78 }),
);
routeGroup.add(pathLine);

const stopGroup = new THREE.Group();
scene.add(stopGroup);
const labelRecords = [];
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const interactiveMeshes = [];
let activeDay = 0;
let selectedStop = -1;
let cameraProgress = 0;
let targetProgress = 0;
let routeScale = 1;
let toastTimer;
let wheelTravel = 0;
let wheelResetTimer;
let touchStart = null;
let contextStop = null;

function routeFrame(t) {
  const point = route.getPointAt(t);
  const tangent = route.getTangentAt(t);
  point.z *= routeScale;
  tangent.z *= routeScale;
  tangent.normalize();
  const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
  return { point, tangent, side };
}

function makeMembrane(progress) {
  const { point, tangent } = routeFrame(progress);
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.9, 2.65),
    new THREE.MeshPhysicalMaterial({
      color: '#c3d6aa', emissive: '#425741', emissiveIntensity: .18,
      transparent: true, opacity: .15, roughness: .32, metalness: .04,
      side: THREE.DoubleSide, depthWrite: false,
    }),
  );
  plane.position.set(point.x, 1.13, point.z);
  plane.rotation.y = Math.atan2(tangent.x, tangent.z);
  plane.userData.membrane = true;
  stopGroup.add(plane);
  // A fine top edge catches the light and makes the translucent sheet readable.
  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(4.9, .025, .035),
    new THREE.MeshBasicMaterial({ color: '#d7e4be', transparent: true, opacity: .57 }),
  );
  edge.position.set(point.x, 2.47, point.z);
  edge.rotation.y = Math.atan2(tangent.x, tangent.z);
  stopGroup.add(edge);
}

function updateDayInfo(index) {
  activeDay = index;
  const day = days[activeDay];
  const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long' }).format(day.date);
  const month = new Intl.DateTimeFormat('en-GB', { month: 'long' }).format(day.date);
  const dayNumber = day.date.getDate();
  const ordinal = dayNumber % 100 >= 11 && dayNumber % 100 <= 13
    ? 'th'
    : ({ 1: 'st', 2: 'nd', 3: 'rd' }[dayNumber % 10] || 'th');
  const year = document.createElement('span');
  year.className = 'date-year';
  year.textContent = String(day.date.getFullYear());
  dateTitle.replaceChildren(`${weekday} ${dayNumber}${ordinal} ${month}`, document.createElement('br'), year);
  subtitle.textContent = day.subtitle;
  const visibleEventCount = day.events.filter((event, eventIndex) => !hiddenStopKeys.has(String(event.id ?? `${activeDay}:${eventIndex}`))).length;
  eventCount.textContent = `${visibleEventCount} ${visibleEventCount === 1 ? 'thing' : 'things'} today`;
  allDayNote.classList.toggle('visible', day.allDayEvents.length > 0);
  allDayEventsHost.replaceChildren(...day.allDayEvents.map((title) => {
    const event = document.createElement('strong');
    event.textContent = title;
    return event;
  }));
  restoreHiddenButton.hidden = hiddenStopKeys.size === 0;
  restoreHiddenButton.textContent = `Restore hidden (${hiddenStopKeys.size})`;
  loadNextSevenButton.hidden = !googleCalendarMode || index !== days.length - 1;
  updateDayMenuSelection();
  updateSelectedLabel();
}

function buildJourney() {
  routeScale = Math.max(1, days.length / 3);
  routeGroup.scale.set(1, 1, routeScale);
  stopGroup.clear();
  labelHost.replaceChildren();
  labelRecords.length = 0;
  interactiveMeshes.length = 0;
  const connectorLayer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  connectorLayer.classList.add('connector-layer');
  connectorLayer.setAttribute('aria-hidden', 'true');
  labelHost.appendChild(connectorLayer);

  days.forEach((day, dayIndex) => {
    day.events.forEach((event, index) => {
      const progress = (dayIndex + event.progress) / days.length;
      const { point, tangent, side } = routeFrame(progress);
      const pos = point.clone().addScaledVector(side, event.side * 1.18);
      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(.022, 12, 10),
        new THREE.MeshBasicMaterial({ color: '#222222' }),
      );
      marker.position.set(point.x, .03, point.z);
      const key = String(event.id ?? `${dayIndex}:${index}`);
      if (!hiddenStopKeys.has(key)) stopGroup.add(marker);

      const label = document.createElement('button');
      label.className = 'event-label';
      label.type = 'button';
      label.dataset.side = '0';
      label.style.setProperty('--event-color', event.color);
      const time = document.createElement('time');
      time.textContent = event.time;
      const title = document.createElement('strong');
      title.textContent = event.title;
      label.replaceChildren(time, title);
      if (event.detail) {
        const detail = document.createElement('em');
        detail.textContent = event.detail;
        label.appendChild(detail);
      }
      label.setAttribute('aria-label', `${event.title}, ${event.time}`);
      label.addEventListener('click', () => selectStop(index, dayIndex));
      label.addEventListener('contextmenu', (event) => {
        event.preventDefault();
        contextStop = labelRecords.find((record) => record.element === label);
        openEventContextMenu(event.clientX, event.clientY);
      });
      labelHost.appendChild(label);
      const labelPoint = new THREE.Vector3(point.x, .35, point.z);
      const connector = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      connector.classList.add('appointment-connector');
      connectorLayer.appendChild(connector);
      labelRecords.push({ element: label, marker, connector, point: labelPoint, markerPoint: point.clone().setY(.03), index, dayIndex, progress });
    });
  });

  updateDayInfo(activeDay);
  requestAnimationFrame(updateLabels);
}

function selectStop(index, dayIndex = activeDay) {
  activeDay = dayIndex;
  selectedStop = index;
  const selectedLabel = labelRecords.find((record) => record.index === index && record.dayIndex === dayIndex);
  if (selectedLabel) {
    // Stop before reaching the card so it stays ahead in the walking view
    // instead of passing underneath the camera and disappearing behind it.
    const dayStart = dayIndex / days.length;
    targetProgress = Math.max(dayStart, selectedLabel.progress - .15 / days.length);
  }
  updateDayInfo(activeDay);
  updateSelectedLabel();
  updateLabels();
  const event = days[dayIndex].events[index];
  showToast(`${event.title} · ${event.time}`);
}

function updateSelectedLabel() {
  labelRecords.forEach(({ element, index, dayIndex }) => element.classList.toggle('selected', dayIndex === activeDay && index === selectedStop));
}

function stopKey(record) {
  const event = days[record.dayIndex].events[record.index];
  return String(event.id ?? `${record.dayIndex}:${record.index}`);
}

function isStopHidden(record) {
  return hiddenStopKeys.has(stopKey(record));
}

function closeEventContextMenu() {
  eventContextMenu.hidden = true;
  contextStop = null;
}

function openEventContextMenu(x, y) {
  eventContextMenu.hidden = false;
  const menuWidth = eventContextMenu.offsetWidth || 140;
  const menuHeight = eventContextMenu.offsetHeight || 48;
  eventContextMenu.style.left = `${Math.max(12, Math.min(x, window.innerWidth - menuWidth - 12))}px`;
  eventContextMenu.style.top = `${Math.max(12, Math.min(y, window.innerHeight - menuHeight - 12))}px`;
  hideEventButton.focus();
}

function hideStop(record) {
  if (!record) return;
  hiddenStopKeys.add(stopKey(record));
  localStorage.setItem(hiddenStorageKey, JSON.stringify([...hiddenStopKeys]));
  record.marker.removeFromParent();
  closeEventContextMenu();
  updateDayInfo(activeDay);
  updateLabels();
}

function restoreHiddenStops() {
  hiddenStopKeys.clear();
  localStorage.removeItem(hiddenStorageKey);
  labelRecords.forEach((record) => {
    if (!record.marker.parent) stopGroup.add(record.marker);
  });
  updateDayInfo(activeDay);
  updateLabels();
}

function updateLabels() {
  const width = renderer.domElement.clientWidth;
  const height = renderer.domElement.clientHeight;
  const ordered = [...labelRecords].sort((a, b) => a.progress - b.progress);
  // Keep the chosen appointment as the visual focus after the camera arrives.
  // This lets the approaching card stay black and large in the settled view.
  const focusedStop = labelRecords.find((record) =>
    record.dayIndex === activeDay && record.index === selectedStop && !isStopHidden(record));
  const nextStops = focusedStop
    ? [focusedStop, ...ordered.filter((record) => !isStopHidden(record) && record.progress > focusedStop.progress)]
    : ordered.filter((record) => !isStopHidden(record) && record.progress >= targetProgress - .005);
  const nextStop = nextStops[0];
  labelRecords.forEach((record) => {
    const { element, connector, point, markerPoint } = record;
    const aheadIndex = nextStops.indexOf(record);
    const projected = point.clone().project(camera);
    const x = (projected.x * .5 + .5) * width;
    const y = (-projected.y * .5 + .5) * height;
    const inView = projected.z > -1 && projected.z < 1 && point.distanceTo(camera.position) < 12 && x > -130 && x < width + 130 && y > -110 && y < height + 130;
    const cardWidth = element.offsetWidth || 230;
    const side = Number(element.dataset.side);
    const safeX = side < 0
      ? THREE.MathUtils.clamp(x, cardWidth + 16, width - 16)
      : side > 0
        ? THREE.MathUtils.clamp(x, 16, width - cardWidth - 16)
        : THREE.MathUtils.clamp(x, cardWidth / 2 + 16, width - cardWidth / 2 - 16);
    // Lift cards farther down the path so the following appointment's time
    // remains visible above the focused card, like a clearer street horizon.
    const peekLift = aheadIndex > 0
      ? Math.min(90, aheadIndex * (width < 700 ? 38 : 54))
      : 0;
    const cardY = y - peekLift;
    element.style.left = `${safeX}px`;
    element.style.top = `${cardY}px`;
    const markerProjected = markerPoint.clone().project(camera);
    const markerX = (markerProjected.x * .5 + .5) * width;
    const markerY = (-markerProjected.y * .5 + .5) * height;
    connector.setAttribute('x1', String(markerX));
    connector.setAttribute('y1', String(markerY));
    connector.setAttribute('x2', String(safeX));
    connector.setAttribute('y2', String(cardY));
    const distance = aheadIndex >= 0 ? aheadIndex : nextStops.length + 1;
    const shade = Math.min(170, 34 + distance * 39);
    element.style.setProperty('--distance-scale', String(Math.max(.56, 1.15 - distance * .15)));
    element.style.setProperty('--distance-opacity', String(Math.max(.42, 1 - distance * .17)));
    element.style.setProperty('--distance-color', `rgb(${shade}, ${shade}, ${shade})`);
    connector.style.stroke = `rgb(${shade}, ${shade}, ${shade})`;
    element.style.zIndex = String(100 - Math.max(0, ordered.indexOf(labelRecords.find((record) => record.element === element))));
    element.classList.toggle('upcoming', element === nextStop?.element);
    const hidden = isStopHidden(record);
    element.classList.toggle('hidden-event', hidden);
    element.classList.toggle('visible', inView && !hidden);
    connector.style.display = inView && !hidden ? '' : 'none';
  });
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 1800);
}

function closeDayMenu() {
  dayMenu.hidden = true;
  navToggle.setAttribute('aria-expanded', 'false');
}

function setDay(index) {
  if (index < 0 || index >= days.length) {
    showToast(index < 0 ? 'You’re at the first sample day.' : 'You’re at the last sample day.');
    return;
  }
  targetProgress = Math.min(.995, (index + .012) / days.length);
  selectedStop = -1;
  closeDayMenu();
  showToast(index === activeDay ? 'Back to the beginning of this day.' : 'Following the path to that day.');
}

function moveStop(direction) {
  const ordered = labelRecords
    .filter((record) => record.dayIndex === activeDay && !isStopHidden(record))
    .sort((a, b) => a.progress - b.progress);
  const current = ordered.findIndex((record) => record.index === selectedStop);
  const next = current >= 0
    ? ordered[current + direction]
    : direction > 0
      ? ordered[0]
      : ordered.at(-1);
  if (next) {
    selectStop(next.index, next.dayIndex);
    return;
  }
  // Once this day has no more stops in the requested direction, keep walking
  // through the calendar one day at a time, including days with no events.
  setDay(activeDay + direction);
}

walkBackButton.addEventListener('click', () => moveStop(-1));
walkForwardButton.addEventListener('click', () => moveStop(1));

function buildDayMenu() {
  dayMenu.replaceChildren();
  days.forEach((day, index) => {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'day-option';
    option.setAttribute('role', 'menuitem');
    const title = document.createElement('strong');
    title.textContent = new Intl.DateTimeFormat('en-GB', { weekday: 'long', month: 'long', day: 'numeric' }).format(day.date);
    const summary = document.createElement('span');
    const stopCount = day.events.filter((_, eventIndex) => !hiddenStopKeys.has(String(day.events[eventIndex].id ?? `${index}:${eventIndex}`))).length;
    summary.textContent = `${stopCount} ${stopCount === 1 ? 'thing' : 'things'}${day.allDayEvents.length ? ` · ${day.allDayEvents.length} all-day ${day.allDayEvents.length === 1 ? 'event' : 'events'}` : ''}`;
    option.append(title, summary);
    option.addEventListener('click', () => setDay(index));
    dayMenu.appendChild(option);
  });
  updateDayMenuSelection();
}

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function parseGoogleDate(dateText) {
  const [year, month, day] = dateText.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatEventTime(date) {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(date);
}

async function googleApiPages(url) {
  const items = [];
  let nextUrl = url;
  while (nextUrl) {
    const response = await fetch(nextUrl, { headers: { Authorization: `Bearer ${googleAccessToken}` } });
    if (!response.ok) {
      const errorBody = await response.json().catch(() => null);
      const reason = errorBody?.error?.message || errorBody?.error?.errors?.[0]?.reason;
      throw new Error(`Google Calendar returned ${response.status}${reason ? `: ${reason}` : '.'}`);
    }
    const body = await response.json();
    items.push(...(body.items || []));
    nextUrl = body.nextPageToken ? `${url}&pageToken=${encodeURIComponent(body.nextPageToken)}` : null;
  }
  return items;
}

async function fetchCalendarRange(startDate, dayCount, calendars) {
  const start = new Date(startDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + dayCount);
  const importedDays = Array.from({ length: dayCount }, (_, index) => {
    const date = new Date(start);
    date.setDate(date.getDate() + index);
    return { date, subtitle: '', allDayEvents: [], events: [] };
  });
  const dayByKey = new Map(importedDays.map((day, index) => [localDateKey(day.date), { day, index }]));
  const timeMin = encodeURIComponent(start.toISOString());
  const timeMax = encodeURIComponent(end.toISOString());
  const allEvents = await Promise.all(calendars.map((calendar) => {
    const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar.id)}/events?timeMin=${timeMin}&timeMax=${timeMax}&singleEvents=true&orderBy=startTime&showDeleted=false&maxResults=2500`;
    return googleApiPages(base).then((events) => events.map((event) => ({ calendar, event })));
  }));

  allEvents.flat().forEach(({ calendar, event }) => {
    const title = event.summary || 'Untitled event';
    if (event.start?.date) {
      let cursor = parseGoogleDate(event.start.date);
      const endDate = parseGoogleDate(event.end.date);
      while (cursor < endDate) {
        const entry = dayByKey.get(localDateKey(cursor));
        if (entry) entry.day.allDayEvents.push(title);
        cursor.setDate(cursor.getDate() + 1);
      }
      return;
    }
    if (!event.start?.dateTime) return;
    const startTime = new Date(event.start.dateTime);
    const dayEntry = dayByKey.get(localDateKey(startTime));
    if (!dayEntry) return;
    const finish = event.end?.dateTime ? new Date(event.end.dateTime) : startTime;
    const minutes = startTime.getHours() * 60 + startTime.getMinutes();
    dayEntry.day.events.push({
      id: `${calendar.id}:${event.id}`,
      time: `${formatEventTime(startTime)} — ${formatEventTime(finish)}`,
      title,
      detail: event.location || '',
      color: '#333333',
      progress: minutes / 1440,
      side: 0,
    });
  });
  importedDays.forEach((day) => day.events.sort((a, b) => a.progress - b.progress));
  return importedDays;
}

async function loadGoogleCalendar() {
  connectCalendarButton.disabled = true;
  connectCalendarButton.textContent = 'Loading calendars…';
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const calendars = await googleApiPages('https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=owner&showDeleted=false&maxResults=250');
    googleCalendars = calendars.filter((calendar) => calendar.accessRole === 'owner' && !calendar.deleted);
    if (!googleCalendars.length) throw new Error('No calendars found under My Calendars.');

    days = await fetchCalendarRange(today, 7, googleCalendars);
    googleCalendarMode = true;
    activeDay = 0;
    selectedStop = -1;
    cameraProgress = 0;
    targetProgress = 0;
    buildDayMenu();
    buildJourney();
    connectCalendarButton.textContent = `Refresh Google Calendar (${googleCalendars.length})`;
    showToast(`Loaded 7 days from ${googleCalendars.length} calendars.`);
  } catch (error) {
    connectCalendarButton.textContent = 'Connect Google Calendar';
    showToast(error.message || 'Could not load Google Calendar.');
  } finally {
    connectCalendarButton.disabled = false;
  }
}

async function loadNextSevenDays() {
  if (!googleCalendarMode || !googleAccessToken || loadNextSevenButton.disabled) return;
  loadNextSevenButton.disabled = true;
  loadNextSevenButton.textContent = 'Loading…';
  const firstNewDay = days.length;
  try {
    const start = new Date(days.at(-1).date);
    start.setDate(start.getDate() + 1);
    const nextDays = await fetchCalendarRange(start, 7, googleCalendars);
    days = [...days, ...nextDays];
    activeDay = firstNewDay;
    selectedStop = -1;
    cameraProgress = (firstNewDay + .012) / days.length;
    targetProgress = cameraProgress;
    buildDayMenu();
    buildJourney();
    showToast('Loaded the next 7 days.');
  } catch (error) {
    showToast(error.message || 'Could not load the next 7 days.');
  } finally {
    loadNextSevenButton.disabled = false;
    loadNextSevenButton.textContent = 'Load next 7 days';
  }
}

loadNextSevenButton.addEventListener('click', loadNextSevenDays);

connectCalendarButton.addEventListener('click', () => {
  if (!window.google?.accounts?.oauth2) {
    showToast('Google sign-in is still loading. Please try again.');
    return;
  }
  if (!googleTokenClient) {
    googleTokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: googleClientId,
      scope: 'https://www.googleapis.com/auth/calendar.readonly',
      callback: (response) => {
        if (response.error) {
          showToast(`Google sign-in failed: ${response.error}`);
          return;
        }
        googleAccessToken = response.access_token;
        loadGoogleCalendar();
      },
      error_callback: (error) => showToast(error.message || 'Google sign-in was cancelled.'),
    });
  }
  googleTokenClient.requestAccessToken();
});

function updateDayMenuSelection() {
  [...dayMenu.children].forEach((option, index) => {
    if (index === activeDay) option.setAttribute('aria-current', 'date');
    else option.removeAttribute('aria-current');
  });
}

navToggle.addEventListener('click', () => {
  const open = dayMenu.hidden;
  dayMenu.hidden = !open;
  navToggle.setAttribute('aria-expanded', String(open));
});
hideEventButton.addEventListener('click', () => hideStop(contextStop));
restoreHiddenButton.addEventListener('click', restoreHiddenStops);
document.addEventListener('click', (event) => {
  if (!event.target.closest('#day-menu, #nav-toggle')) closeDayMenu();
  if (!event.target.closest('#event-context-menu')) closeEventContextMenu();
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeDayMenu();
    closeEventContextMenu();
  }
  if (!eventContextMenu.hidden && event.key === 'Enter') {
    hideStop(contextStop);
    return;
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  if (event.target.closest('input, textarea, select, #day-menu, #nav-toggle')) return;
  event.preventDefault();
  moveStop(event.key === 'ArrowUp' ? 1 : -1);
});

window.addEventListener('wheel', (event) => {
  if (event.ctrlKey || !dayMenu.hidden) return;
  event.preventDefault();
  const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaMode === 2 ? event.deltaY * host.clientHeight : event.deltaY;
  wheelTravel += delta;
  clearTimeout(wheelResetTimer);
  wheelResetTimer = setTimeout(() => { wheelTravel = 0; }, 180);
  if (Math.abs(wheelTravel) >= 65) {
    moveStop(wheelTravel > 0 ? 1 : -1);
    wheelTravel = 0;
  }
}, { passive: false });

renderer.domElement.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch') return;
  touchStart = { x: event.clientX, y: event.clientY };
});
renderer.domElement.addEventListener('pointerup', (event) => {
  if (!touchStart || event.pointerType !== 'touch') return;
  const deltaY = touchStart.y - event.clientY;
  const deltaX = event.clientX - touchStart.x;
  touchStart = null;
  if (Math.abs(deltaY) < 48 || Math.abs(deltaY) < Math.abs(deltaX) * 1.2) return;
  moveStop(deltaY > 0 ? 1 : -1);
});
renderer.domElement.addEventListener('pointercancel', () => { touchStart = null; });

const soundButton = document.querySelector('#sound-toggle');
soundButton.setAttribute('aria-pressed', 'false');
soundButton.addEventListener('click', () => {
  const enabled = soundButton.getAttribute('aria-pressed') !== 'true';
  soundButton.setAttribute('aria-pressed', String(enabled));
  showToast(enabled ? 'A little ambient sound, coming soon.' : 'Sound is off.');
});

renderer.domElement.addEventListener('pointermove', (event) => {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactiveMeshes, false);
  renderer.domElement.style.cursor = hits.length ? 'pointer' : 'default';
});

renderer.domElement.addEventListener('click', (event) => {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(interactiveMeshes, false)[0];
  if (hit) selectStop(hit.object.userData.stopIndex, hit.object.userData.dayIndex);
});

function resize() {
  const width = host.clientWidth;
  const height = host.clientHeight;
  camera.aspect = width / height;
  camera.fov = width < 700 ? 63 : 56;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  updateLabels();
}
window.addEventListener('resize', resize);

let clock = 0;
function animate() {
  requestAnimationFrame(animate);
  clock += .008;
  cameraProgress += (targetProgress - cameraProgress) * .075;
  if (Math.abs(targetProgress - cameraProgress) < .0005) cameraProgress = targetProgress;
  const progress = THREE.MathUtils.clamp(cameraProgress, 0, .999);
  const cameraPoint = routeFrame(progress).point;
  const lookProgress = Math.min(.999, progress + .36 / days.length);
  const lookPoint = routeFrame(lookProgress).point;
  camera.position.set(cameraPoint.x, .5, cameraPoint.z);
  camera.lookAt(lookPoint.x, .36, lookPoint.z);
  const dayAtCamera = Math.min(days.length - 1, Math.floor(progress * days.length));
  if (dayAtCamera !== activeDay) {
    const lastReached = [...labelRecords].reverse().find((record) => record.dayIndex === dayAtCamera && record.progress <= progress && !isStopHidden(record));
    selectedStop = lastReached?.index ?? -1;
    updateDayInfo(dayAtCamera);
  }
  routeGroup.position.x = 0;
  renderer.render(scene, camera);
  updateLabels();
}

resize();
buildDayMenu();
buildJourney();
animate();
