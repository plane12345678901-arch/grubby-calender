const now = new Date();
const year = now.getFullYear();
const month = now.getMonth();
const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
const storageKey = `grubby-meetings-${monthKey}`;

const grid = document.querySelector("#calendarGrid");
const form = document.querySelector("#meetingForm");
const backdrop = document.querySelector("#modalBackdrop");
const titleInput = document.querySelector("#meetingTitle");
const dateInput = document.querySelector("#meetingDate");
const startInput = document.querySelector("#startTime");
const endInput = document.querySelector("#endTime");
const idInput = document.querySelector("#meetingId");
const deleteButton = document.querySelector("#deleteButton");
const formError = document.querySelector("#formError");
const shareBackdrop = document.querySelector("#shareBackdrop");
const shareList = document.querySelector("#shareList");
const shareText = document.querySelector("#shareText");
const shareStatus = document.querySelector("#shareStatus");

const sharedMeetings = loadSharedMeetings();
let meetings = sharedMeetings || loadMeetings();

function loadSharedMeetings() {
  if (!location.hash.startsWith("#share=")) return null;
  try {
    const encoded = location.hash.slice(7);
    const json = decodeURIComponent(escape(atob(encoded)));
    const shared = JSON.parse(json);
    if (!Array.isArray(shared)) return null;
    return shared.map((meeting, index) => ({
      id: `shared-${index}`,
      title: String(meeting.title || "Shared meeting"),
      date: String(meeting.date || ""),
      start: String(meeting.start || ""),
      end: String(meeting.end || ""),
      color: String(meeting.color || "lime"),
      shared: true
    })).filter((meeting) => meeting.date.startsWith(monthKey) && meeting.start && meeting.end);
  } catch {
    return null;
  }
}

function loadMeetings() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveMeetings() {
  localStorage.setItem(storageKey, JSON.stringify(meetings));
}

function dateString(day) {
  return `${monthKey}-${String(day).padStart(2, "0")}`;
}

function formatTime(value) {
  const [hours, minutes] = value.split(":");
  return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" })
    .format(new Date(2000, 0, 1, Number(hours), Number(minutes)));
}

function renderHeader() {
  const monthName = new Intl.DateTimeFormat("en", { month: "long" }).format(now);
  document.querySelector("#monthTitle").textContent = monthName.toUpperCase();
  document.querySelector("#monthNote").textContent = sharedMeetings
    ? `Shared schedule · ${meetings.length} ${meetings.length === 1 ? "meeting" : "meetings"}.`
    : `${meetings.length} ${meetings.length === 1 ? "meeting" : "meetings"} on the books.`;
  document.querySelector("#dateStamp").textContent = new Intl.DateTimeFormat("en", {
    weekday: "short", month: "short", day: "numeric", year: "numeric"
  }).format(now).toUpperCase();
  updateNextMeeting();
}

function renderCalendar() {
  grid.innerHTML = "";
  const firstDay = new Date(year, month, 1).getDay();
  const mondayOffset = (firstDay + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Math.ceil((mondayOffset + daysInMonth) / 7) * 7;

  for (let index = 0; index < cells; index += 1) {
    const day = index - mondayOffset + 1;
    const cell = document.createElement("div");
    cell.className = "day";

    if (day < 1 || day > daysInMonth) {
      cell.classList.add("empty");
      cell.setAttribute("aria-hidden", "true");
    } else {
      const date = dateString(day);
      const isToday = day === now.getDate();
      const dayMeetings = meetings
        .filter((meeting) => meeting.date === date)
        .sort((a, b) => a.start.localeCompare(b.start));

      if (isToday) cell.classList.add("today");
      cell.innerHTML = `<span class="day-number">${day}</span>${isToday ? '<span class="today-label">TODAY <span class="smiley" aria-hidden="true"></span></span>' : ''}<div class="meeting-list"></div>`;
      cell.setAttribute("aria-label", `Add meeting on ${new Intl.DateTimeFormat("en", { month: "long", day: "numeric" }).format(new Date(year, month, day))}`);
      cell.addEventListener("click", () => openModal(date));

      const list = cell.querySelector(".meeting-list");
      dayMeetings.slice(0, 3).forEach((meeting) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "meeting-chip";
        chip.dataset.color = meeting.color || "lime";
        chip.innerHTML = `<span class="meeting-title"></span><span class="meeting-time">${formatTime(meeting.start)}–${formatTime(meeting.end)}</span>`;
        chip.querySelector(".meeting-title").textContent = meeting.title;
        chip.setAttribute("aria-label", `Edit ${meeting.title}, ${formatTime(meeting.start)} to ${formatTime(meeting.end)}`);
        chip.addEventListener("click", (event) => {
          event.stopPropagation();
          openModal(date, meeting);
        });
        list.append(chip);
      });
      if (dayMeetings.length > 3) {
        const more = document.createElement("span");
        more.className = "more-count";
        more.textContent = `+${dayMeetings.length - 3} more`;
        list.append(more);
      }
    }
    grid.append(cell);
  }
}

function updateNextMeeting() {
  const next = meetings
    .map((meeting) => ({ ...meeting, timestamp: new Date(`${meeting.date}T${meeting.start}`).getTime() }))
    .filter((meeting) => meeting.timestamp >= Date.now())
    .sort((a, b) => a.timestamp - b.timestamp)[0];
  document.querySelector("#nextUpText").textContent = next
    ? `Next: ${next.title} · ${new Intl.DateTimeFormat("en", { weekday: "short", hour: "numeric", minute: "2-digit" }).format(next.timestamp)}`
    : "You're all clear — no upcoming meetings";
}

function openModal(date = dateString(now.getDate()), meeting = null) {
  form.reset();
  formError.textContent = "";
  idInput.value = meeting?.id || "";
  dateInput.value = meeting?.date || date;
  startInput.value = meeting?.start || "09:00";
  endInput.value = meeting?.end || "09:30";
  titleInput.value = meeting?.title || "";
  const selectedColor = meeting?.color || "lime";
  const colorInput = form.querySelector(`input[name="color"][value="${selectedColor}"]`);
  if (colorInput) colorInput.checked = true;
  document.querySelector("#formEyebrow").textContent = meeting ? "EDIT MEETING" : "NEW MEETING";
  document.querySelector("#modalTitle").textContent = meeting ? "Change the details" : "What's happening?";
  deleteButton.hidden = !meeting;
  backdrop.hidden = false;
  document.body.style.overflow = "hidden";
  window.setTimeout(() => titleInput.focus(), 0);
}

function renderShareList() {
  shareList.innerHTML = "";
  const sorted = [...meetings].sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
  if (!sorted.length) {
    shareList.innerHTML = '<p class="share-empty">Add a meeting first, then choose who can see it.</p>';
    return;
  }
  sorted.forEach((meeting) => {
    const label = document.createElement("label");
    label.className = "share-item";
    label.innerHTML = `<input type="checkbox" data-meeting-id="${meeting.id}" ${meeting.shared ? "checked" : ""}>
      <span class="share-item-details"><strong></strong><span>${new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(`${meeting.date}T00:00`))} · ${formatTime(meeting.start)}–${formatTime(meeting.end)}</span></span>
      <span class="privacy-label">${meeting.shared ? "Shared" : "Private"}</span>`;
    label.querySelector("strong").textContent = meeting.title;
    const checkbox = label.querySelector("input");
    checkbox.addEventListener("change", () => {
      meeting.shared = checkbox.checked;
      label.querySelector(".privacy-label").textContent = checkbox.checked ? "Shared" : "Private";
      saveMeetings();
      shareStatus.textContent = checkbox.checked ? `${meeting.title} is selected to share.` : `${meeting.title} is Private.`;
    });
    shareList.append(label);
  });
}

function openShareModal() {
  shareStatus.textContent = "";
  document.querySelector("#sharePreview").hidden = true;
  renderShareList();
  shareBackdrop.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeShareModal() {
  shareBackdrop.hidden = true;
  document.body.style.overflow = "";
}

function buildShareText() {
  const selected = meetings
    .filter((meeting) => meeting.shared)
    .sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
  if (!selected.length) return "";
  const monthName = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(now);
  return [`Grubby's shared meetings — ${monthName}`, "", ...selected.map((meeting) => {
    const day = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(new Date(`${meeting.date}T00:00`));
    return `${day} · ${formatTime(meeting.start)}–${formatTime(meeting.end)} · ${meeting.title}`;
  })].join("\n");
}

function buildShareUrl() {
  const selected = meetings
    .filter((meeting) => meeting.shared)
    .map(({ title, date, start, end, color }) => ({ title, date, start, end, color }));
  if (!selected.length) return "";
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(selected))));
  const baseUrl = location.protocol === "file:"
    ? "https://plane12345678901-arch.github.io/grubby-calender/"
    : location.href;
  const url = new URL(baseUrl);
  url.hash = `share=${encoded}`;
  return url.href;
}

function closeModal() {
  backdrop.hidden = true;
  document.body.style.overflow = "";
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!dateInput.value.startsWith(monthKey)) {
    formError.textContent = "Keep it simple — choose a date in this month.";
    return;
  }
  if (endInput.value <= startInput.value) {
    formError.textContent = "The end time needs to be after the start time.";
    return;
  }
  const meeting = {
    id: idInput.value || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
    title: titleInput.value.trim(),
    date: dateInput.value,
    start: startInput.value,
    end: endInput.value,
    color: form.querySelector('input[name="color"]:checked').value,
    shared: meetings.find((item) => item.id === idInput.value)?.shared || false
  };
  meetings = meetings.filter((item) => item.id !== meeting.id);
  meetings.push(meeting);
  saveMeetings();
  render();
  closeModal();
});

deleteButton.addEventListener("click", () => {
  meetings = meetings.filter((meeting) => meeting.id !== idInput.value);
  saveMeetings();
  render();
  closeModal();
});

document.querySelector("#addMeetingButton").addEventListener("click", () => openModal());
document.querySelector("#openShareButton").addEventListener("click", openShareModal);
document.querySelector("#closeShareButton").addEventListener("click", closeShareModal);
document.querySelector("#doneShareButton").addEventListener("click", closeShareModal);
document.querySelector("#shareSelectedButton").addEventListener("click", async () => {
  const text = buildShareText();
  const url = buildShareUrl();
  if (!url) {
    shareStatus.textContent = "Select at least one meeting to share.";
    return;
  }
  shareText.value = url;
  document.querySelector("#sharePreview").hidden = false;
  try {
    if (navigator.share) {
      await navigator.share({ title: "Grubby's meetings", text, url });
      shareStatus.textContent = "URL shared! Private meetings were not included.";
    } else {
      await navigator.clipboard.writeText(url);
      shareStatus.textContent = "URL copied! Private meetings were not included.";
    }
  } catch (error) {
    if (error.name !== "AbortError") shareStatus.textContent = "Copy the URL shown above to share it.";
  }
});
document.querySelector("#closeModalButton").addEventListener("click", closeModal);
document.querySelector("#cancelButton").addEventListener("click", closeModal);
backdrop.addEventListener("click", (event) => { if (event.target === backdrop) closeModal(); });
shareBackdrop.addEventListener("click", (event) => { if (event.target === shareBackdrop) closeShareModal(); });
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!backdrop.hidden) closeModal();
  if (!shareBackdrop.hidden) closeShareModal();
});

function render() {
  renderHeader();
  renderCalendar();
}

render();
