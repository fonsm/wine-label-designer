// Made by the build (scripts/styleFiles.mjs): the addresses of the photo style files.
declare module 'virtual:style-files' {
  const files: Readonly<Record<'runtime' | 'udnie' | 'sketch' | 'ink', string>>;
  export default files;
}
