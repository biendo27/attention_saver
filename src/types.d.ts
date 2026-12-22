declare module '*.css'
declare module '*.svg?raw' {
  const svg: string
  export default svg
}
declare module '*?inline' {
  const text: string
  export default text
}
