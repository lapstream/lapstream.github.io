export const REPO = 'https://github.com/lapstream/lapstream'
export const DOWNLOAD = `${REPO}/releases`

// TODO: point these at /docs/ once the guide is published here.
export const GUIDE = `${REPO}/tree/main/guide`
export const guide = (page: string) => `${REPO}/blob/main/guide/${page}.md`
