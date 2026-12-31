# Opening Zemp Desktop for the first time

These are the words for readers on the first opening of Zemp Desktop on a Mac. They go on the
release's page, and into **Using Zemp Desktop** in Help (step 28). They were written on
1 January 2027 from the owner's first opening of an image downloaded as a reader downloads one, on
macOS 27.2; every sentence quoted from the Mac is the Mac's own, read from its own tables on that
version, in British English. On a Mac set to another English a word may differ (**Move to Trash**
for **Move to Bin**).

## The words

Zemp Desktop 0.1 is an open preview, and it has not been sent to Apple to be checked. A Mac asks
you once before it opens such an app. This is the same for every app that Apple has not checked;
it does not mean that anything was found in it.

1. Open the file you downloaded, `Zemp-Desktop-0.1.0.dmg`. A window opens with **Zemp Desktop** and
   the **Applications** folder in it.
2. Drag **Zemp Desktop** onto **Applications**.
3. Open **Zemp Desktop** from Applications. The Mac says:

   > **“Zemp Desktop” Not Opened**
   >
   > Apple could not verify “Zemp Desktop” is free of malware that may harm your Mac or
   > compromise your privacy.

   Press **Done**. (The other button, **Move to Bin**, throws the app away.)
4. Open **System Settings**, choose **Privacy & Security**, and go down to **Security**. It
   says: *“Zemp Desktop” was blocked to protect your Mac.* Press **Open Anyway** beside it.
5. The Mac asks once more:

   > **Open “Zemp Desktop”?**
   >
   > Apple is not able to verify that it is free from malware that could harm your Mac or
   > compromise your privacy. Don’t open this unless you are certain it is from a trustworthy
   > source.

   Press **Open Anyway**, and give your Mac's password or your fingerprint when it asks.
6. Zemp Desktop opens. From now on it opens like any other app, and the Mac does not ask again.

## Why you can be certain of the source

- The app's code is public, under the Apache 2.0 licence, and the image is built from that code
  by GitHub's own computers, where anyone can read how.
- The app speaks to no network: it reads and writes the folders of your projects and its own
  settings, and nothing else.
- Download it from the project's own page of releases, and from nowhere else.

## What was seen, and what was not

- **Seen, on macOS 27.2:** the image downloaded with a browser, opened, and the app started; the
  Mac gave its message about malware first, and the app started properly afterwards.
- **Not tried:** the app was opened from the image's own window, without step 2. An app dragged
  to Applications afterwards is a new copy, and the Mac may ask for it once more in the same way.
- **Not tried:** macOS 15 and 26, where the same steps are expected, and macOS 14 and earlier,
  where pressing Control, clicking the app and choosing **Open** is expected to do in one step.
