import { ScrollViewStyleReset } from "expo-router/html";
import { type PropsWithChildren } from "react";

const fonts = `
@font-face { font-family: "Pretendard"; src: url("/fonts/Pretendard-Regular.woff2") format("woff2"); font-weight: 400; font-style: normal; font-display: block; }
@font-face { font-family: "Pretendard"; src: url("/fonts/Pretendard-Medium.woff2") format("woff2"); font-weight: 500; font-style: normal; font-display: block; }
@font-face { font-family: "Pretendard"; src: url("/fonts/Pretendard-SemiBold.woff2") format("woff2"); font-weight: 600; font-style: normal; font-display: block; }
@font-face { font-family: "Pretendard"; src: url("/fonts/Pretendard-Bold.woff2") format("woff2"); font-weight: 700; font-style: normal; font-display: block; }
@font-face { font-family: "Pretendard-Regular"; src: url("/fonts/Pretendard-Regular.woff2") format("woff2"); font-weight: 100 900; font-style: normal; font-display: block; }
@font-face { font-family: "Pretendard-Medium"; src: url("/fonts/Pretendard-Medium.woff2") format("woff2"); font-weight: 100 900; font-style: normal; font-display: block; }
@font-face { font-family: "Pretendard-SemiBold"; src: url("/fonts/Pretendard-SemiBold.woff2") format("woff2"); font-weight: 100 900; font-style: normal; font-display: block; }
@font-face { font-family: "Pretendard-Bold"; src: url("/fonts/Pretendard-Bold.woff2") format("woff2"); font-weight: 100 900; font-style: normal; font-display: block; }
html, body, #root { height: 100%; background: #ffffff; }
body {
  font-family: "Pretendard", "Noto Sans KR", sans-serif;
  -webkit-font-smoothing: antialiased;
  text-rendering: geometricPrecision;
}
`;

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="ko">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: fonts }} />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "document.fonts.load('16px Pretendard-Regular');document.fonts.load('16px Pretendard-Medium');document.fonts.load('16px Pretendard-SemiBold');document.fonts.load('16px Pretendard-Bold');",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
