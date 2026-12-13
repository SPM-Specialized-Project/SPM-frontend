import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

export const IconKhoaHoc = (props: IconProps) => (
  <svg viewBox="0 0 20 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <path d="M18 3.8h-4V1.9C14 .85 13.1 0 12 0H8C6.9 0 6 .85 6 1.9v1.9H2C.9 3.8 0 4.6 0 5.7V16.1C0 17.2.9 18 2 18h16c1.1 0 2-.8 2-1.9V5.7c0-1.1-.9-1.9-2-1.9ZM12 3.8H8V1.9h4v1.9Z" fill="currentColor" />
  </svg>
);

export const OverviewIcon = (props: IconProps) => (
  <svg viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <rect x="3" y="6" width="22" height="16" rx="2" stroke="currentColor" strokeWidth="2" />
    <path d="M7 10h14M7 14h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const IconDangKyMonHoc = (props: IconProps) => (
  <svg viewBox="0 0 22 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <path d="m11 0 11 5.7-11 5.7L0 5.7 11 0Zm-7 9.6v3.8l7 3.6 7-3.6V9.6l-7 3.6-7-3.6Zm16 .3h2v3.4h-2V9.9Z" fill="currentColor" />
  </svg>
);

export const IconLichSu = (props: IconProps) => (
  <svg viewBox="0 0 22 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <path d="M13 9h4c.6 0 1 .4 1 1s-.4 1-1 1h-5c-.6 0-1-.4-1-1V4c0-.6.4-1 1-1s1 .4 1 1v5Zm6-6a10 10 0 1 1-16 4l1.4-.9A8 8 0 1 0 17.7 4.3L15 3l.9-1.4L19 3Z" fill="currentColor" />
  </svg>
);

export const IconThuVien = (props: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <path d="M2.3 3.8h1.2v17.4H2.3A1.5 1.5 0 0 1 .8 19.7V5.3a1.5 1.5 0 0 1 1.5-1.5Zm3 3h5.9v14.4H6.8a1.5 1.5 0 0 1-1.5-1.5V8.3c0-.8.7-1.5 1.5-1.5Zm7.4-5.3h2.2c.8 0 1.5.7 1.5 1.5v17.4h-2.2c-.8 0-1.5-.7-1.5-1.5V3c0-.8.7-1.5 1.5-1.5Zm4.6 2.3 1.6-.2c.8-.1 1.5.5 1.6 1.3l1.4 15.9c.1.8-.5 1.5-1.3 1.6l-1.6.2-1.7-18.8Z" fill="currentColor" />
  </svg>
);

export const IconThongKe = (props: IconProps) => (
  <svg viewBox="0 0 19 10" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <path d="M1.5 10A1.5 1.5 0 1 0 1.5 7a1.5 1.5 0 0 0 0 3ZM7.5 4A1.5 1.5 0 1 0 7.5 1a1.5 1.5 0 0 0 0 3ZM12 8.5A1.5 1.5 0 1 0 12 5a1.5 1.5 0 0 0 0 3ZM17.5 3A1.5 1.5 0 1 0 17.5 0a1.5 1.5 0 0 0 0 3Z" fill="currentColor" />
    <path d="m2.5 7.5 4-4M8.5 3l2.5 2.5M13 5.5l3.5-3" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

export const IconLichHoc = (props: IconProps) => (
  <svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <path d="M4 0v2m12-2v2M2.5 1.3h15c1.4 0 2.5 1.1 2.5 2.5v13.7c0 1.4-1.1 2.5-2.5 2.5h-15A2.5 2.5 0 0 1 0 17.5V3.8c0-1.4 1.1-2.5 2.5-2.5ZM0 6.3h20M15.6 8.8h1.3v1.3h-1.3V8.8Z" stroke="currentColor" strokeWidth="1.25" />
  </svg>
);

export const IconGiamSat = (props: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <path d="M19.14 12.94c.04-.3.06-.61.06-.94s-.02-.64-.07-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7.28 7.28 0 0 0-1.63-.94l-.36-2.54A.48.48 0 0 0 13.9 2h-3.8a.48.48 0 0 0-.48.41l-.36 2.54a7.28 7.28 0 0 0-1.63.94l-2.39-.96a.48.48 0 0 0-.61.22L2.71 8.47a.5.5 0 0 0 .12.64l2.02 1.58a6.7 6.7 0 0 0 0 1.88l-2.02 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.12.2.36.29.61.22l2.39-.96c.5.39 1.04.71 1.63.94l.36 2.54c.04.24.24.41.48.41h3.8c.24 0 .44-.17.48-.41l.36-2.54c.59-.23 1.13-.55 1.63-.94l2.39.96c.23.08.49-.01.61-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.02-1.58ZM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" fill="currentColor" />
  </svg>
);
