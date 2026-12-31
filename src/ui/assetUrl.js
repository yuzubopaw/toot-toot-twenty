/** Address of a picture in public/images/v2, relative so the game works from any folder. */
export function artUrl(file) {
  return `${import.meta.env.BASE_URL}images/v2/${file}`;
}
