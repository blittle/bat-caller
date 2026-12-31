# Design

## Goal

People finish the game knowing how a bat lives, and how disease carried by people and a changing climate make that harder.

## Decided so far

These are working choices. The first three were suggested and not objected to, so they are easy to change.

* One species: the little brown bat, in a New York valley
* You can do everything right and still die. The story then goes on with a survivor
* 3D, with the camera close behind the bat
* The rules in Blood, compiled to WebAssembly, played in a browser

Still open: who it is for. Children in a classroom need shorter sessions and gentler deaths than adults.

## This test

Four nights of 200 seconds each, then the pup's first flight. Eat enough to have milk for the pup, and get home before sunrise.

| Call | Shows the land | Shows moths | Shows midge swarms | Moths hear it | Energy |
|---|---|---|---|---|---|
| Quiet, by itself about three times a second | Not at all | 4 m | 4 m | 3 m | Free |
| Loud, tapped | 30 m | 12 m | 18 m | 7 m | 0.1 |
| Loud, full | 80 m | 31 m | 46 m | 43 m | 1.0 |

* She holds a good height by herself, leans away from trees, and slows down near an insect she is locked onto. Steering always overrides her height.
* An echo shows an insect **where it was**. Only the one she is locked onto shows where it is now.
* Moths that hear her swerve left or right for 2.5 seconds. Every insect keeps its height, so she only has to follow it sideways. Real moths also dive. Midges can't hear her, but are worth a seventh as much.
* One swarm always waits outside the barn at the start of the night.
* Midge swarms break up and form elsewhere, so no spot feeds her all night.
* The meadow never changes. Learning it is how a player gets better.
* An echo is not light. It has no color and casts no glow, but it shows distance, shape and texture, nearest first. Rough things answer from any side, flat boards mostly when faced squarely, and calm water not at all. Echoes of land are pale blue, moths warm, and the owl red. The real stars and Milky Way are always overhead.
* Each ping leaves a still map in lines of equal distance from where she called, over black land. It shows only what that call could reach, reaches 1.6 times as far as in the rules, and crumbles in under three seconds. A soft ping redraws what is near without wiping a wider map behind it. Her automatic calls show no land.
* **Pinging is how she hunts.** A ping locks her onto the nearest insect ahead within 17 m, and she turns after it, brakes and scoops it from 1.5 m away. A lock lasts 2.2 seconds, or 1.3 on a moth that heard her, so the player keeps pinging, as real bats call faster while closing in. Without a lock she gets no help and must pass within half a meter.
* A moth that has swerved is too tired to do it again for 5 seconds, so a ping can't drive it away forever.
* The stars are the real June sky over New York, facing south from the barn. The Milky Way is NASA's map of real star measurements. The faint glow of the air and of a distant town are painted, and the sky turns more slowly than the night passes.
* The bat is drawn about four times life size, so she can be seen.
* The pup calls every 8 seconds, and a ring shows the way home. Once she has milk to give, or sunrise is 15 seconds away, a bright barn marker with the distance stays on until she is inside. On night 1 a message repeats too.

All of these are game numbers, not measurements.

## Difficulty

The first night should be easy: flying and hunting are never what makes the game hard. Later nights get harder through new things in the world.

| Night | Adds |
|---|---|
| 1 | Nothing: warm and still |
| 2 | The pup needs two feeds, not one |
| 3 | Pup and a great horned owl |
| 4 | Pup, owl, wind and one shower |
| 5 | The pup's first flight. Nothing can go wrong |
| Hidden | The next summer. Nobody can win it |

* A night that goes wrong is tried again. Nothing is lost for good.
* One rule wins every night: fill her energy to the mark (65), fly home, and that is one feed. Night 1 needs one and the others two. The last feed wins at once, at any hour.
* Milk once made is hers until she feeds, so the flight home never takes it back.
* A feed costs 36 energy, so even from full she must hunt again before the next.
* The night waits while she is in the barn, and she leaves when the player chooses. Coming home without milk costs nothing. In the last 15 seconds before sunrise, coming home ends the night.
* The air holds 160 midges in 20 swarms, and 40 moths. Eight swarms keep to the pond, where real little brown bats hunt most, and few insects fly near the barn. So she must go out and find her way back.
* Rain shortens echoes by 30%, grounds about four in five insects and makes flying cost 60% more.
* The owl can't hear her calls, because owls don't hear sounds that high. It watches from a treetop and dives. It is faster than she is and follows any turn, so without a dive it nearly always strikes. One strike costs 15 energy, and the second kills. It never dives near the barn.
* If she is still out at sunrise, a red-tailed hawk dives at her out of the sky. Nothing shakes it off, but she is safe if she reaches the barn first, which takes it about four seconds. Hawks and falcons do hunt bats by day.
* **Dive** is its own button (E or right-click with a keyboard and mouse), shown on phones only on the nights with an owl, at the bottom left. Ping is at the bottom right. She drops aside, the way she steers or else away from the owl. In the last 0.9 seconds before the owl arrives, that makes it shoot past. A dive costs 1 energy and she rests 1.1 seconds before the next, so diving too early is a mistake. Pinging never dodges.
* Real owls fly almost silently. She hears it by her own calls coming back off it: pips that quicken and rise as it nears, from its side. A ring closes around her in step, and turns red when it is time to dive.

## The ending

* Winning night 4 opens night 5, the pup's first flight: a five-second film at the barn, then half a minute in the air beside it.
* The player flies as before, with no owl, weather, hunger or gauges. The pup wobbles at first, learns, and flies a ring around her.
* The film opens like a photo: by moonlight, both bats hang head down on the boards with folded wings, as real ones roost. No echo shows until the pup calls in the air.
* The pup calls about every six seconds, and answers her pings.
* It leaves to the south and climbs into the Milky Way, where it grows small and fades. She turns after it by herself, the view tilts up, and rings from its calls show where it is. The last second is only stars.
* The tune is a music box lullaby in G, written as notes in `web/music.js`. Its first bar starts when the pup's wings catch the air.

## The hidden night

"Fly again" after the pup's flight leads to a sixth night, and nothing else does. The home screen never shows it, and it is never saved. It is the next summer in the same valley, and it starts like any other night. Each harm gets its own moment:

1. **Light.** At about 14 seconds, or sooner if she flies out, five cold floodlights come on one by one on a new datacenter past the pond. The stars go out. For the first time the player sees the valley by light and not by echo.
2. **Drought.** The light shows cracked mud where the water was, and straw-colored grass.
3. **Poison.** The last 16 midges and 9 moths circle below the lamps. A meal fills the bar, then the bar turns a sick green and drops by 1.35 times what the meal gave. Each meal also leaves her slower and harder to steer.

* The bar stops at 60, so the mark at 65 stays out of reach. If she eats nothing, hunger grows after 45 seconds. Either way she comes down within about two minutes, most often on the dry pond.
* The pup calls three times, and nobody answers.
* The panel gives one line to each cause. "Try to change it" opens ways to help, with sources. The poison is much faster than in real life. The "Real bats" sheet does not mention this night, so it stays a surprise.
* The datacenter stands for globalization: it serves people far away, and it never sleeps. Its cooling fans drone all night, louder as she comes near.
* The rules are in `src/summer.blood`.

## Words

* The page is cool white and pale blue. Crimson means danger, and nothing else.
* Every message is one short line. Icons show energy, milk and the time until sunrise.
* Night 1 opens with the controls and the goal, once each visit. After that, the game teaches while she flies. Each tip shows once, ever, and the settings can start them over. Warnings always show.
* Each night ends with one fact that fits how it went. The rest, with sources, waits in the "Real bats" sheet.

## The full game

* **Summer:** hunt, drink, nurse. Ends when the pup flies.
* **Winter:** choose a roost, then decide which disturbances are worth waking for. Keep it short.
* **The same valley in different years.** You learn it, then people change it. A fungus from Europe arrives, and later the pond shrinks in hot, dry years.
* No levels or skill points. You grow by knowing the valley and the colony, and by going on as your daughter.
* Wind turbines wait for a later chapter about the hoary bat, which they kill far more often.

## Sources

| Fact | Source |
|---|---|
| Ordinary calls cost a flying bat almost nothing | [Speakman and Racey 1991](https://www.nature.com/articles/350421a0) |
| Very loud calls do cost energy (tested on Nathusius' pipistrelle) | [Currie and others 2020](https://link.springer.com/article/10.1038/s41559-020-1249-8) |
| Moths can hear some bats over 30 m away; a quiet bat gets within 3.5 m | [Goerlitz and others 2010](https://pubmed.ncbi.nlm.nih.gov/20727755/) |
| Pups fly at about 3 weeks | [Animal Diversity Web](https://animaldiversity.org/accounts/Myotis_lucifugus) |
| Waking uses about 80 to 90% of winter energy in about 1% of the time | [Reeder and others 2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3380050) |
| The white-nose fungus was introduced recently, most likely from Europe | [Drees and others 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5727414) |
| People probably carried it, and can still spread it | [National Park Service](https://home.nps.gov/articles/white-nose-syndrome-faqs.htm) |
| Fewer bats raise young in hot, dry years (western North America) | [Adams 2010](https://zendy.io/title/10.1890/09-0091.1) |
| Little brown bats came on 14% of lit nights and 65% of dark nights in Connecticut | [Seewagen and Adams 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8131776/) |
| An insecticide, chlorpyrifos, gave big brown bats tremors and made them fly badly in a lab | [Eidels and others 2016](https://doi.org/10.1007/s00244-016-0307-3) |
| Ways to help: less light, fewer pesticides | [National Park Service](https://www.nps.gov/subjects/bats/conservation-at-home.htm) |

To check before relying on it: how much of a little brown bat's diet is moths, how drought affects bats in New York, and which local moths can hear.
