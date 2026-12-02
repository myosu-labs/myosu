import { router } from "expo-router";
import { View } from "react-native";
import { css, px } from "../../src/theme";
import { Chip, ComposerIsland, Phone, PushHeader, T } from "../../src/ui";

const prompts = ["외국인이 5일 연속 사는 반도체 종목", "오늘은 왜 주식과 금으로 돈이 몰렸어요?", "반도체는 왜 선도로 이동하고 있어요?"];

export default function ChatScreen() {
  return (
    <Phone
      header={
        <PushHeader
          title="묘수"
          sub="확인된 사실만 답합니다"
          onBack={() => router.replace("/home")}
        />
      }
      dock={<ComposerIsland />}
    >
      <View style={{ paddingHorizontal: px("--phone-body-pad-x"), paddingTop: px("--chat-empty-pad-top") }}>
        <T size={px("--font-size-title-md")} weight={600}>
          확인하고 싶은 흐름을 물어보세요
        </T>
        <T size={px("--font-size-body-md")} weight={400} color={css["--text-secondary"]} style={{ marginTop: px("--chat-empty-title-gap") }}>
          종목명과 코드는 탐색에서 찾고, 말로 묻는 질문은 여기에 남겨 주세요.
        </T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: px("--chip-gap"), marginTop: px("--chat-empty-prompt-gap") }}>
          {prompts.map((prompt) => (
            <Chip key={prompt} label={prompt} />
          ))}
        </View>
      </View>
    </Phone>
  );
}
