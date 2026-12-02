/** Error yang pesannya aman ditampilkan ke pengguna. Error lain disembunyikan di UI. */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserFacingError";
  }
}
