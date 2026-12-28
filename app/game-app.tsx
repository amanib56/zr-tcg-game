"use client";

import { DeckWorkshop, DuelField, MatchupLab, RuleTuning } from "./game/features";
import { usePlaytest } from "./game/usePlaytest";

export default function GameApp() {
  const game = usePlaytest();
  switch (game.view) {
    case "arena":
      return <DuelField
        match={game.match}
        youTeam={game.youTeam}
        enemyTeam={game.enemyTeam}
        youStartingClass={game.youStartingClass}
        enemyStartingClass={game.enemyStartingClass}
        classes={game.classes}
        cards={game.cards}
        rules={game.rules}
        deck={game.deck}
        active={game.active}
        selectedEnemy={game.selectedEnemy}
        targetKey={game.targetKey}
        cardPreview={game.cardPreview}
        motion={game.motion}
        messageVisible={game.messageVisible}
        mulliganMode={game.mulliganMode}
        mulliganSelection={game.mulliganSelection}
        actions={game.actions}
        message={game.message}
        onBegin={game.begin}
        onChooseStartingClass={game.setStartingClass}
        onEnd={() => game.act("end")}
        onTarget={game.setTargetKey}
        onPlayCard={game.playCard}
        onToggleMulligan={() => game.setMulliganMode(true)}
        onMulligan={game.mulligan}
        onCancelMulligan={() => { game.setMulliganMode(false); game.setMulliganSelection([]); }}
        onMatchups={() => game.setView("matchups")}
        onTuning={() => game.setView("tuning")}
      />;
    case "deck":
      return <DeckWorkshop
        classes={game.classes}
        cards={game.cards}
        team={game.youTeam}
        enemyTeam={game.enemyTeam}
        deck={game.deck}
        aiDifficulty={game.aiDifficulty}
        aiPersonality={game.aiPersonality}
        rules={game.rules}
        onToggleClass={game.toggleClass}
        onAddCard={game.addCardToDeck}
        onRemoveCard={game.removeCardFromDeck}
        onAiDifficulty={game.setAiDifficulty}
        onAiPersonality={game.setAiPersonality}
        onDeal={game.prepareBattle}
        onShowMatchups={() => game.setView("matchups")}
      />;
    case "matchups":
      return <MatchupLab youTeam={game.youTeam} enemyTeam={game.enemyTeam} classes={game.classes} cards={game.cards} rules={game.rules} runs={game.runs} simulation={game.simulation} onRuns={game.setRuns} onSimulation={game.setSimulation} onEditDeck={() => game.setView("deck")} />;
    case "tuning":
      return <RuleTuning rules={game.rules} classes={game.classes} cards={game.cards} loaded={game.loaded} onRule={game.setRule} onClass={game.setClassValue} onCard={game.setCardValue} onReset={game.reset} />;
  }
}
