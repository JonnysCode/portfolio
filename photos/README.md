# Photos

Put photos of a project into its folder. They appear on its page, in the guidebook
and on a line of prints in the glen. Nothing else needs editing.

| Project | Folder (the link opens GitHub’s upload page) |
|---|---|
| **Bikes** | |
| Custom Bike Build | [`photos/bike-build`](https://github.com/JonnysCode/portfolio/upload/main/photos/bike-build) |
| Vintage Restoration | [`photos/bike-restoration`](https://github.com/JonnysCode/portfolio/upload/main/photos/bike-restoration) |
| Wheel Building | [`photos/wheel-building`](https://github.com/JonnysCode/portfolio/upload/main/photos/wheel-building) |
| **Carpentry** | |
| Dining Table | [`photos/dining-table`](https://github.com/JonnysCode/portfolio/upload/main/photos/dining-table) |
| Record Player | [`photos/record-player`](https://github.com/JonnysCode/portfolio/upload/main/photos/record-player) |
| Coffee Table | [`photos/coffee-table`](https://github.com/JonnysCode/portfolio/upload/main/photos/coffee-table) |
| Record Cabinet | [`photos/record-cabinet`](https://github.com/JonnysCode/portfolio/upload/main/photos/record-cabinet) |
| On the Workbench | [`photos/workbench-wip`](https://github.com/JonnysCode/portfolio/upload/main/photos/workbench-wip) |
| **Rooms** | |
| Living Room Concept | [`photos/living-room`](https://github.com/JonnysCode/portfolio/upload/main/photos/living-room) |
| Material Boards | [`photos/moodboards`](https://github.com/JonnysCode/portfolio/upload/main/photos/moodboards) |
| Small Space Layout | [`photos/small-space`](https://github.com/JonnysCode/portfolio/upload/main/photos/small-space) |

- **Order and cover:** files are sorted by name, and the first one is the cover. `01 …`, `02 …` sets the order.
- **Caption:** the rest of the file name. `02 First ride.jpg` becomes “First ride”; `IMG_1234.jpg` gets none.
- **Formats:** JPEG, PNG, WebP. Export HEIC photos as JPEG first.
- Pushing to `main` publishes them. The build makes the small web versions.

> **This repository is public, and phones write the place into every photo.** The
> website never shows it, but the file here would. Before you commit photos, run
>
> ```bash
> npm run photos
> ```
>
> It shrinks them to 2400 px and removes the location. If you upload on GitHub
> instead, switch the location off when you pick the photos (iPhone: Options → Location).
