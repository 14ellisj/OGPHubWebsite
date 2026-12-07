const movie = document.querySelector('#movie');
const video = movie.querySelector('video');
const filmError = document.querySelector('#film-error');
video.addEventListener('error', () => { filmError.hidden = false; });
document.querySelector('#watch').addEventListener('click', () => {
  movie.showModal();
  if (video.error) {
    filmError.hidden = true;
    video.load();
  }
  video.play().catch(() => {});
});
document.querySelector('#close').addEventListener('click', () => movie.close());
movie.addEventListener('close', () => video.pause());
