import { router } from "expo-router";
import { View } from "react-native";
import { useScreener } from "../../src/screener";
import { css, px } from "../../src/theme";
import { TurnList } from "../../src/turns";
import { Chip, Phone, PushHeader, T } from "../../src/ui";

const prompts = ["외국인이 5일 연속 사는 반도체 종목", "오늘은 왜 주식과 금으로 돈이 몰렸어요?", "반도체는 왜 선도로 이동하고 있어요?"];

export default function ChatScreen() {
  const { turns, ask } = useScreener();
  return (
    <Phone
      header={
        <PushHeader
          title="묘수"
          sub="확인된 사실만 답합니다"
          onBack={() => router.replace("/home")}
        />
      }
    >
      <View style={{ paddingHorizontal: px("--phone-body-pad-x"), paddingTop: px("--chat-empty-pad-top") }}>
        {turns.length === 0 ? (
          <>
            <T size={px("--font-size-title-md")} weight={600}>
              확인하고 싶은 흐름을 물어보세요
            </T>
            <T size={px("--font-size-body-md")} weight={400} color={css["--text-secondary"]} style={{ marginTop: px("--chat-empty-title-gap") }}>
              종목 코드와 이름 전체는 탐색에서 열고, 조건 문장은 여기서 고릅니다.
            </T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: px("--chip-gap"), marginTop: px("--chat-empty-prompt-gap") }}>
              {prompts.map((prompt) => (
                <Chip key={prompt} label={prompt} onPress={() => void ask(prompt)} />
              ))}
            </View>
          </>
        ) : (
          <TurnList turns={turns} />
        )}
      </View>
    </Phone>
  );
}
