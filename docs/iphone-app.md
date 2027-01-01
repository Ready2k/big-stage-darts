# The iPhone and iPad app

[Arcade mode](player-manual.md#arcade-mode) as an app, with the whole game on the
device. It needs no computer and no internet once it is installed: every game, the computer
player, the tour and the coach all work on a train.

- **On an iPad** it has the same screens as the computer: the broadcast show with walk-ons,
  the crowd and the caller, or the plain scoreboard, for one to six players who pass it round.
  It is always sideways and fills the whole screen. If it opens in a smaller window, that is
  iPadOS remembering the last one: press the green button at the window's top left.
- **On an iPhone** held upright it has the pages phones get, made for one hand. Turn it on its
  side for the broadcast show, also in the middle of a match. If your iPhone is locked
  upright, press **Big show**, and the button with a phone on it to go back.

The first time, The Gaffer shows you how to throw: three darts, then a short match against Dave
from next door. Only then does it ask your name. Press **Skip** if you know how it works. To see
it again, press **Learn to throw again**, in Settings or, on an upright iPhone, under **Me**. The
match with Dave counts for nothing.

The menu is shorter than on the computer:

| | |
|---|---|
| **Play** | Five well-known games, and the others under **More games** |
| **Career** | The tour, the coach and your stats |
| **Party** | The party games and, on an iPad or an iPhone's side, cups |

It isn't in the App Store. You put it on your own iPhone or iPad from a Mac. The steps below say
iPhone; an iPad works the same way.

## What you need

- An iPhone or iPad with iOS 17 or iPadOS 17, or later.
- A Mac with [Xcode](https://apps.apple.com/app/xcode/id497799835), which is free in the Mac
  App Store and big, so start the download early. Open it once and let it install the parts
  for iOS.
- [Node.js](https://nodejs.org), which the Mac has already if `./start.sh` works there.
- An Apple account. The free one will do.

## Put it on your iPhone

1. In the folder of the game, run `./ios.sh`. It fetches the newest version, packs the game and
   opens Xcode. The first time it downloads about 3 MB of extra parts.
2. In Xcode, choose **Settings > Accounts** and add your Apple account.
3. Click **BigStageDarts** at the top of the list on the left, then **Signing &
   Capabilities**, and pick your name as the **Team**. If Xcode says the bundle identifier is
   taken, change it to something of your own, such as `com.yourname.darts`.
4. Connect the iPhone with a cable, unlock it and tap **Trust**. Then pick it at the top of
   the Xcode window, where it says which device to use.
5. Press the play button. The first time, the iPhone asks for two things:
   - **Settings > Privacy & Security > Developer Mode**: switch it on. The phone restarts.
   - **Settings > General > VPN & Device Management**: tap your account and trust it.

With a free Apple account the app stops opening after 7 days. Connect the phone and press the
play button again to renew it. Don't delete the app first: that deletes your saved games.

## Update it

Run `./ios.sh` and press play in Xcode again. It keeps the team you picked. It ends with the
version it packed, and the app shows the same one while it starts and in **Settings**. If they
differ, the update hasn't reached your device yet.

## TestFlight, to share it

TestFlight needs Apple's [developer membership](https://developer.apple.com/programs/), $99 a
year. Then the app no longer stops after 7 days, though each TestFlight version ends after 90.

1. Join, and wait for Apple's confirmation. In Xcode, pick the new team under **Signing &
   Capabilities**.
2. Go to [App Store Connect](https://appstoreconnect.apple.com), then **Apps > + > New App**.
   Pick the bundle identifier from Xcode.
3. In Xcode, pick **Any iOS Device** at the top, then **Product > Archive**. When it's done,
   press **Distribute App** and choose TestFlight.
4. In App Store Connect, open **TestFlight** and add yourself as an internal tester. Install
   Apple's TestFlight app on the iPhone and the game shows up there.

Raise **Build** under the **General** tab in Xcode before each new upload.

## What is different from the computer

- Everything you hear is a recording, because the model that makes the caller's voice is too
  big for a phone. About 960 first names are recorded too. If yours isn't, the caller leaves
  the name out, and a nickname or catchphrase you made up yourself is only shown.
- The coach's tips are only shown, not said, since they are full of numbers.
- If you hear nothing, look at the silent switch and the volume, and at the loudspeaker button
  at the top of the match. The upright pages on an iPhone only have the sounds of your own darts.
- Friends can't join with their own phones. Several people can play by passing the device
  round, on an iPad or on an iPhone's side. Upright, an iPhone is for you against the computer.
- What you win here stays here. Nothing is copied to or from the computer.
- Closing the app in the middle of a match ends the match. A tour match can be played again.
