/** 엑셀을 읽는 도구는 파일을 올릴 때만 받는다. 화면을 여는 시간을 늘리지 않는다. */
export async function readSheet(file: Blob) {
  const { readSheet: read } = await import("read-excel-file/browser");
  return read(file);
}
