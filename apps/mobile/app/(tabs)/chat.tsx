import { Empty, Phone, TabIsland, T } from "../../src/ui";
import { css, px } from "../../src/theme";
import { View } from "react-native";

export default function ChatScreen() {
  return (
    <Phone dock={<TabIsland current="chat" />}>
      <View style={{ paddingHorizontal: px("--phone-body-pad-x"), paddingTop: px("--space-8") }}>
        <T size={px("--section-title-size")} weight={700} color={css["--text-primary"]}>
          묘수
        </T>
        <Empty title="대화는 다음 단계예요" body="자연어 질문과 카드 응답은 로드맵 2단계입니다. 지금은 홈과 탐색에서 시세를 봅니다." />
      </View>
    </Phone>
  );
}
