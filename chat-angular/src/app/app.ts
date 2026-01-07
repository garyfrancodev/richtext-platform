import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { ChatPageComponent } from './chat-page.component';
import { NxWelcome } from './nx-welcome';

@Component({
  imports: [RouterModule, ChatPageComponent],
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected title = 'chat-angular';
}
