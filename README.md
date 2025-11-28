<!-- PROJECT LOGO -->
<br />
<div align="center">
  <a href="https://github.com/ryxians/brennog">
    <img src="documents/assets/brennog-rustic-home-crafted-logo.jpg" alt="Logo" width="140" height="80">
  </a>

<h3 align="center">Brennog</h3>

  <p align="center">
    From Welsh bren “hill” or bran “crow,” blended with nog from “eggnog”/“brew”
    Meaning: A person who brews, blends, or concocts edible or drinkable things for joy.
  </p>
</div>



<!-- TABLE OF CONTENTS -->
<details>
  <summary>Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#built-with">Built With</a></li>
      </ul>
    </li>
    <li>
      <a href="#getting-started">Getting Started</a>
      <ul>
        <li><a href="#prerequisites">Prerequisites</a></li>
        <li><a href="#installation">Installation</a></li>
        <li><a href="#migrations">Migrations</a></li>
      </ul>
    </li>
    <li><a href="#roadmap">Roadmap</a></li>
    <li><a href="#contributing">Contributing</a></li>
  </ol>
</details>



<!-- ABOUT THE PROJECT -->
## About The Project

From Welsh bren “hill” or bran “crow,” blended with nog from “eggnog”/“brew”.

Tone: Feels rustic and home‑crafted; could suggest someone who “brews” or “concocts.”

Meaning: A person who brews, blends, or concocts edible or drinkable things for joy.

Example: “She’s a real brennog — last week it was juniper syrups, this week it’s fire‑apple chutney.”

<p align="right">(<a href="#readme-top">back to top</a>)</p>



### Built With

* Bun
* TailwindCss
* Hono
* DrizzleORM
* MySQL
* ShadCN
* React Aria Components

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- GETTING STARTED -->
## Getting Started

To get a local copy up and running follow these simple example steps.

### Prerequisites

This project utilized the following dependencies
* Bun
  ```sh
  curl -fsSL https://bun.sh/install | bash
  ```

### Installation

1. Clone the repo
   ```sh
   git clone https://github.com/ryxians/brennog.git
   ```
2. Install dependencies
   ```sh
   bun install
   ```
3. Enter environment variables in `.env`
   ```env
   DATABASE_URL = 'ENTER YOUR DB URL';
   ```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

### Migrations
Store table definitions in the `server/db/schema.ts` file.

generate migrations using the drizzle-kit generate command and then apply them using the drizzle-kit migrate command

<p align="right">(<a href="#readme-top">back to top</a>)</p>


<!-- ROADMAP -->
## Roadmap

- [ ] Feature 1
- [ ] Feature 2
- [ ] Feature 3
    - [ ] Nested Feature

See the [open issues](https://github.com/ryxians/brennog/issues) for a full list of proposed features (and known issues).

<p align="right">(<a href="#readme-top">back to top</a>)</p>



<!-- CONTRIBUTING -->
## Contributing

Contributions are what make the open source community such an amazing place to learn, inspire, and create. Any contributions you make are **greatly appreciated**.

If you have a suggestion that would make this better, please fork the repo and create a pull request. You can also simply open an issue with the tag "enhancement".
Don't forget to give the project a star! Thanks again!

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'ISSUE-#/Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

Update `documents` directory with any relevant documentation.

<p align="right">(<a href="#readme-top">back to top</a>)</p>
