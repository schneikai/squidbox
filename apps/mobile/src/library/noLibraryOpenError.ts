// What reading the open library throws while none is open: everything that does renders below
// LibraryGate (app/_layout.tsx) or runs for what does.
export default function noLibraryOpenError(): Error {
  return new Error('No library is open (see LibraryGate in app/_layout.tsx).');
}
