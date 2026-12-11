const reviewGrid = document.querySelector('#agua-review-grid');
const videoGrid = document.querySelector('#agua-video-grid');
const pageStatus = document.querySelector('#agua-review-page-status');
const pageSize = 6;
let reviews = [];
let showcaseVideos = [];
let currentPage = 0;

const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};

function formatReviewDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? ''
    : new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(date);
}

function makeVideo(video, author, dateValue) {
  const card = element('article', 'agua-video-card');
  const player = document.createElement('video');
  player.controls = true;
  player.playsInline = true;
  player.preload = 'none';
  player.src = video.src;
  if (video.poster) player.poster = video.poster;
  player.setAttribute('aria-label', video.alt || `Vídeo enviado por ${author}`);
  const date = formatReviewDate(dateValue);
  card.append(player, element('p', 'agua-video-card__caption', `Vídeo enviado por ${author}${date ? ` · ${date}` : ''}`));
  return card;
}

function makeReview(review) {
  const card = element('article', 'agua-review-card');
  const heading = element('div', 'agua-review-card__heading');
  const author = element('div', 'agua-review-card__author');
  author.append(element('span', 'agua-review-avatar', review.author?.trim()?.[0]?.toUpperCase() || 'A'));
  author.append(element('strong', '', review.author || 'Cliente'));
  heading.append(author);
  const reviewDate = formatReviewDate(review.date);
  if (reviewDate) {
    const time = element('time', 'agua-review-card__date', reviewDate);
    time.dateTime = review.date;
    heading.append(time);
  } else heading.append(element('span', 'agua-review-card__date', 'Data não informada na fonte'));
  card.append(heading);
  card.append(element('span', 'agua-review-card__stars', '★'.repeat(Math.max(1, Math.min(5, Number(review.rating) || 5)))));
  if (review.variant) card.append(element('p', 'agua-review-card__variant', `Variação: ${review.variant}`));
  if (review.comment) card.append(element('p', 'agua-review-card__comment', review.comment));
  if (Array.isArray(review.details) && review.details.length) {
    const details = element('ul', 'agua-review-card__details');
    for (const detail of review.details) details.append(element('li', '', `${detail.label} ${detail.value}`));
    card.append(details);
  }
  if (Array.isArray(review.photos) && review.photos.length) {
    const photos = element('div', 'agua-review-card__photos');
    for (const photo of review.photos) {
      const image = document.createElement('img');
      image.src = photo.src;
      image.alt = photo.alt || `Foto enviada por ${review.author || 'cliente'}`;
      image.loading = 'lazy';
      image.decoding = 'async';
      photos.append(image);
    }
    card.append(photos);
  }
  if (Array.isArray(review.videos) && review.videos.length) {
    for (const video of review.videos) {
      const disclosure = document.createElement('details');
      disclosure.className = 'agua-review-card__video';
      disclosure.append(element('summary', '', 'Assistir ao vídeo deste relato'));
      const player = document.createElement('video');
      player.controls = true;
      player.playsInline = true;
      player.preload = 'none';
      player.src = video.src;
      if (video.poster) player.poster = video.poster;
      player.setAttribute('aria-label', video.alt || `Vídeo enviado por ${review.author || 'cliente'}`);
      disclosure.append(player);
      card.append(disclosure);
    }
  }
  return card;
}

function renderVideos() {
  videoGrid.replaceChildren(...showcaseVideos.map(video => makeVideo(video, video.author, video.date)));
}

function renderReviews() {
  const start = currentPage * pageSize;
  reviewGrid.replaceChildren(...reviews.slice(start, start + pageSize).map(makeReview));
  const totalPages = Math.ceil(reviews.length / pageSize);
  pageStatus.textContent = `${start + 1}–${Math.min(start + pageSize, reviews.length)} de ${reviews.length} · Página ${currentPage + 1} de ${totalPages}`;
  document.querySelector('[data-review-page="prev"]').disabled = currentPage === 0;
  document.querySelector('[data-review-page="next"]').disabled = currentPage + 1 >= totalPages;
}

document.querySelector('[data-review-page="prev"]').addEventListener('click', () => {
  if (currentPage <= 0) return;
  currentPage -= 1;
  renderReviews();
  reviewGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

document.querySelector('[data-review-page="next"]').addEventListener('click', () => {
  if ((currentPage + 1) * pageSize >= reviews.length) return;
  currentPage += 1;
  renderReviews();
  reviewGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

fetch('/assets/data/agua-reviews.json?v=2', { cache: 'force-cache' })
  .then(response => {
    if (!response.ok) throw new Error('Avaliações indisponíveis');
    return response.json();
  })
  .then(data => {
    reviews = Array.isArray(data.reviews) ? data.reviews : [];
    showcaseVideos = Array.isArray(data.showcaseVideos) ? data.showcaseVideos : [];
    document.querySelector('[data-agua-review-count]').textContent = String(data.count || reviews.length);
    renderVideos();
    renderReviews();
  })
  .catch(() => {
    reviewGrid.textContent = 'As avaliações não puderam ser carregadas agora. Tente atualizar a página.';
    videoGrid.textContent = '';
  });
