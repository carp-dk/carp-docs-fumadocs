// Modules that vite.config.ts provides.
declare module 'virtual:backend-api-document' {
  const document: import('./lib/backend-api').BackendApiDocument;
  export default document;
}
declare module 'virtual:page-dates' {
  const dates: import('./lib/page-dates').PageDates;
  export default dates;
}
