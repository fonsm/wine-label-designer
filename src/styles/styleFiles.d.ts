// Made by the build (scripts/styleFiles.mjs): the addresses of the photo style files.
declare module 'virtual:style-files' {
  const files: Readonly<Record<'runtime' | 'mosaic' | 'udnie', string>>;
  export default files;
}
